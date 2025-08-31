const jwt = require('jsonwebtoken');
const Game = require('../models/Game');
const User = require('../models/User');
const Score = require('../models/Score');

const handleSocketConnection = (io) => {
  // Store connected users
  const connectedUsers = new Map();

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error'));
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, decoded) => {
      if (err) {
        return next(new Error('Authentication error'));
      }
      socket.userId = decoded.userId;
      next();
    });
  });

  io.on('connection', async (socket) => {
    console.log(`User connected: ${socket.userId}`);
    
    // Store user connection
    connectedUsers.set(socket.userId, socket.id);
    
    // Join user's personal room for notifications
    socket.join(`user_${socket.userId}`);

    // Handle game join
    socket.on('join-game', async (gameId) => {
      try {
        const game = await Game.findById(gameId)
          .populate('creator', 'username avatar')
          .populate('opponent', 'username avatar');

        if (!game) {
          socket.emit('error', { message: 'Game not found' });
          return;
        }

        // Check if user is part of this game
        if (game.creator._id.toString() !== socket.userId && 
            game.opponent._id.toString() !== socket.userId) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        socket.join(`game_${gameId}`);
        socket.emit('game-joined', { gameId, game });
        
        // Notify other player
        const otherUserId = game.creator._id.toString() === socket.userId 
          ? game.opponent._id.toString() 
          : game.creator._id.toString();
        
        io.to(`user_${otherUserId}`).emit('player-joined-game', { gameId });
      } catch (error) {
        console.error('Join game error:', error);
        socket.emit('error', { message: 'Server error' });
      }
    });

    // Handle game move (calling a number)
    socket.on('call-number', async (data) => {
      try {
        const { gameId, number } = data;
        
        const game = await Game.findById(gameId);
        if (!game || game.status !== 'active') {
          socket.emit('error', { message: 'Game not found or not active' });
          return;
        }

        // Check if it's the user's turn
        const isCreator = game.creator.toString() === socket.userId;
        const isOpponent = game.opponent.toString() === socket.userId;
        
        if (!isCreator && !isOpponent) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        const currentTurn = isCreator ? 'creator' : 'opponent';
        if (game.gameData.currentTurn !== currentTurn) {
          socket.emit('error', { message: 'Not your turn' });
          return;
        }

        // Add number to called numbers if not already called
        if (!game.gameData.calledNumbers.includes(number)) {
          game.gameData.calledNumbers.push(number);
          
          // Switch turn
          game.gameData.currentTurn = isCreator ? 'opponent' : 'creator';
          await game.save();

          // Broadcast the move to all players in the game
          io.to(`game_${gameId}`).emit('number-called', {
            number,
            calledBy: socket.userId,
            nextTurn: game.gameData.currentTurn,
            calledNumbers: game.gameData.calledNumbers
          });

          // Check for win conditions
          await checkForWin(game, io);
        }
      } catch (error) {
        console.error('Call number error:', error);
        socket.emit('error', { message: 'Server error' });
      }
    });

    // Handle game invitation
    socket.on('send-invitation', async (data) => {
      try {
        const { opponentId, gameId } = data;
        
        // Check if opponent is online
        const opponentSocketId = connectedUsers.get(opponentId);
        if (opponentSocketId) {
          io.to(opponentSocketId).emit('game-invitation', {
            gameId,
            from: socket.userId
          });
        }
      } catch (error) {
        console.error('Send invitation error:', error);
        socket.emit('error', { message: 'Server error' });
      }
    });

    // Handle invitation response
    socket.on('invitation-response', async (data) => {
      try {
        const { gameId, accepted } = data;
        
        const game = await Game.findById(gameId);
        if (!game) {
          socket.emit('error', { message: 'Game not found' });
          return;
        }

        if (accepted) {
          game.status = 'active';
          game.startedAt = new Date();
          await game.save();

          // Notify both players
          io.to(`game_${gameId}`).emit('game-started', { gameId });
        } else {
          game.status = 'cancelled';
          await game.save();

          // Notify creator
          const creatorSocketId = connectedUsers.get(game.creator.toString());
          if (creatorSocketId) {
            io.to(creatorSocketId).emit('invitation-declined', { gameId });
          }
        }
      } catch (error) {
        console.error('Invitation response error:', error);
        socket.emit('error', { message: 'Server error' });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`);
      connectedUsers.delete(socket.userId);
    });
  });
};

// Check for win conditions
const checkForWin = async (game, io) => {
  try {
    const { calledNumbers } = game.gameData;
    
    // Check creator's board
    const creatorWins = checkBingoWin(game.gameData.creatorBoard, calledNumbers);
    const opponentWins = checkBingoWin(game.gameData.opponentBoard, calledNumbers);

    if (creatorWins || opponentWins) {
      // Determine winner
      let winnerId = null;
      if (creatorWins && opponentWins) {
        // Both won simultaneously - creator wins by default
        winnerId = game.creator;
      } else if (creatorWins) {
        winnerId = game.creator;
      } else if (opponentWins) {
        winnerId = game.opponent;
      }

      if (winnerId) {
        // Update game
        game.status = 'completed';
        game.winner = winnerId;
        game.completedAt = new Date();
        game.duration = Math.floor((game.completedAt - game.startedAt) / (1000 * 60)); // minutes
        await game.save();

        // Update scores
        await updateScores(game.creator.toString(), winnerId.toString() === game.creator.toString());
        await updateScores(game.opponent.toString(), winnerId.toString() === game.opponent.toString());

        // Notify players
        io.to(`game_${game._id}`).emit('game-ended', {
          gameId: game._id,
          winner: winnerId,
          duration: game.duration
        });
      }
    }
  } catch (error) {
    console.error('Check win error:', error);
  }
};

// Check for Bingo win
const checkBingoWin = (board, calledNumbers) => {
  // Check rows
  for (let i = 0; i < 5; i++) {
    if (board[i].every(num => calledNumbers.includes(num))) {
      return true;
    }
  }
  
  // Check columns
  for (let j = 0; j < 5; j++) {
    if (board.every(row => calledNumbers.includes(row[j]))) {
      return true;
    }
  }
  
  // Check diagonals
  if (board[0][0] && board[1][1] && board[2][2] && board[3][3] && board[4][4] &&
      calledNumbers.includes(board[0][0]) && calledNumbers.includes(board[1][1]) &&
      calledNumbers.includes(board[2][2]) && calledNumbers.includes(board[3][3]) &&
      calledNumbers.includes(board[4][4])) {
    return true;
  }
  
  if (board[0][4] && board[1][3] && board[2][2] && board[3][1] && board[4][0] &&
      calledNumbers.includes(board[0][4]) && calledNumbers.includes(board[1][3]) &&
      calledNumbers.includes(board[2][2]) && calledNumbers.includes(board[3][1]) &&
      calledNumbers.includes(board[4][0])) {
    return true;
  }
  
  return false;
};

// Update user scores
const updateScores = async (userId, isWinner) => {
  try {
    // Update user's total stats
    const user = await User.findById(userId);
    if (!user) return;

    user.totalGames += 1;
    if (isWinner) {
      user.totalWins += 1;
      user.weeklyWins += 1;
      user.monthlyWins += 1;
    }
    await user.save();

    // Update score records
    const now = new Date();
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Update weekly score
    let weeklyScore = await Score.findOne({
      user: userId,
      period: 'weekly',
      periodStart: startOfWeek
    });

    if (!weeklyScore) {
      weeklyScore = new Score({
        user: userId,
        period: 'weekly',
        periodStart: startOfWeek,
        periodEnd: endOfWeek
      });
    }

    weeklyScore.totalGames += 1;
    if (isWinner) weeklyScore.wins += 1;
    weeklyScore.winRate = (weeklyScore.wins / weeklyScore.totalGames) * 100;
    await weeklyScore.save();

    // Update monthly score
    let monthlyScore = await Score.findOne({
      user: userId,
      period: 'monthly',
      periodStart: startOfMonth
    });

    if (!monthlyScore) {
      monthlyScore = new Score({
        user: userId,
        period: 'monthly',
        periodStart: startOfMonth,
        periodEnd: endOfMonth
      });
    }

    monthlyScore.totalGames += 1;
    if (isWinner) monthlyScore.wins += 1;
    monthlyScore.winRate = (monthlyScore.wins / monthlyScore.totalGames) * 100;
    await monthlyScore.save();

    // Update overall score
    let overallScore = await Score.findOne({
      user: userId,
      period: 'overall'
    });

    if (!overallScore) {
      overallScore = new Score({
        user: userId,
        period: 'overall',
        periodStart: new Date(0),
        periodEnd: new Date(8640000000000000)
      });
    }

    overallScore.totalGames += 1;
    if (isWinner) overallScore.wins += 1;
    overallScore.winRate = (overallScore.wins / overallScore.totalGames) * 100;
    await overallScore.save();
  } catch (error) {
    console.error('Update scores error:', error);
  }
};

module.exports = { handleSocketConnection };
