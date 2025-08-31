import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, 
  Users, 
  Clock, 
  Trophy,
  CheckCircle,
  XCircle
} from 'lucide-react';
import BingoBoard from './BingoBoard';
import CalledNumbers from './CalledNumbers';
import GameChat from './GameChat';

const GameRoom = () => {
  const { gameId } = useParams();
  const { user } = useAuth();
  const { socket, connected, joinGame, callNumber, respondToInvitation } = useSocket();
  const navigate = useNavigate();

  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [calledNumbers, setCalledNumbers] = useState([]);
  const [myBoard, setMyBoard] = useState([]);
  const [opponentBoard, setOpponentBoard] = useState([]);
  const [gameStatus, setGameStatus] = useState('loading');
  const [showInvitationModal, setShowInvitationModal] = useState(false);
  const [myCompletedLines, setMyCompletedLines] = useState(0);
  const [opponentCompletedLines, setOpponentCompletedLines] = useState(0);
  const [gameStats, setGameStats] = useState({
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    totalLinesCompleted: 0,
    averageLinesPerGame: 0
  });

  useEffect(() => {
    fetchGame();
    loadGameStats();
  }, [gameId]);

  useEffect(() => {
    if (socket && game) {
      // Join the game room
      joinGame(gameId);

      // Listen for game updates
      socket.on('game-joined', handleGameJoined);
      socket.on('number-called', handleNumberCalled);
      socket.on('game-started', handleGameStarted);
      socket.on('game-ended', handleGameEnded);
      socket.on('player-joined-game', handlePlayerJoined);

      return () => {
        socket.off('game-joined');
        socket.off('number-called');
        socket.off('game-started');
        socket.off('game-ended');
        socket.off('player-joined-game');
      };
    }
  }, [socket, game]);

  const fetchGame = async () => {
    // Generate a single Bingo board that both players share
    const generateBingoBoard = () => {
      // Create a Bingo board with numbers 1-25 (no FREE space)
      const board = [];
      
      // Generate numbers 1-25
      const allNumbers = [];
      for (let i = 1; i <= 25; i++) {
        allNumbers.push(i);
      }
      
      // Shuffle the numbers
      for (let i = allNumbers.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allNumbers[i], allNumbers[j]] = [allNumbers[j], allNumbers[i]];
      }
      
      // Generate 5x5 board
      let numberIndex = 0;
      for (let i = 0; i < 5; i++) {
        const row = [];
        for (let j = 0; j < 5; j++) {
          row.push(allNumbers[numberIndex++]);
        }
        board.push(row);
      }
      return board;
    };

    const sharedBoard = generateBingoBoard();

    const dummyGameData = {
      _id: gameId,
      creator: { _id: user._id, username: user.username },
      opponent: { _id: 'opponent-id', username: 'Computer' },
      status: 'active',
      gameData: {
        creatorBoard: sharedBoard,
        opponentBoard: sharedBoard, // Both players have the same board
        calledNumbers: [], // Start with no numbers called
        currentTurn: 'creator'
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setGame(dummyGameData);
    setupGameState(dummyGameData);
    setLoading(false);
  };

  const setupGameState = (gameData) => {
    setGameStatus(gameData.status);
    setCalledNumbers(gameData.gameData.calledNumbers || []);
    
    // Determine which board belongs to current user
    const isCreator = gameData.creator._id === user._id;
    setMyBoard(isCreator ? gameData.gameData.creatorBoard : gameData.gameData.opponentBoard);
    setOpponentBoard(isCreator ? gameData.gameData.opponentBoard : gameData.gameData.creatorBoard);
    
    // Check if it's user's turn
    const currentTurn = gameData.gameData.currentTurn;
    setIsMyTurn(
      (isCreator && currentTurn === 'creator') || 
      (!isCreator && currentTurn === 'opponent')
    );
  };

  const handleGameJoined = (data) => {
    console.log('Joined game:', data);
  };

  const handleNumberCalled = (data) => {
    setCalledNumbers(data.calledNumbers);
    setIsMyTurn(data.nextTurn === (game.creator._id === user._id ? 'creator' : 'opponent'));
    toast.success(`Number ${data.number} called!`);
  };

  const handleGameStarted = (data) => {
    setGameStatus('active');
    setShowInvitationModal(false);
    toast.success('Game has started!');
  };

  const handleGameEnded = (data) => {
    setGameStatus('completed');
    const winner = data.winner === user._id ? 'You' : 'Opponent';
    toast.success(`Game ended! ${winner} won!`);
    
    // Emit game completion event to update stats in real-time
    if (socket) {
      socket.emit('gameCompleted', {
        gameId: gameId,
        winner: data.winner,
        playerStats: {
          userId: user._id,
          isWinner: data.winner === user._id,
          linesCompleted: myCompletedLines
        }
      });
    }
    
    // Update local stats immediately
    const isWinner = data.winner === user._id;
    updateGameStats(isWinner, myCompletedLines);
    
    // Show final stats
    setTimeout(() => {
      const finalStats = {
        gamesPlayed: gameStats.gamesPlayed + 1,
        gamesWon: gameStats.gamesWon + (isWinner ? 1 : 0),
        gamesLost: gameStats.gamesLost + (isWinner ? 0 : 1),
        totalLinesCompleted: gameStats.totalLinesCompleted + myCompletedLines,
        averageLinesPerGame: 0
      };
      finalStats.averageLinesPerGame = finalStats.gamesPlayed > 0 
        ? Math.round((finalStats.totalLinesCompleted / finalStats.gamesPlayed) * 10) / 10 
        : 0;
      
      setGameStats(finalStats);
    }, 1000);
  };

  const handlePlayerJoined = (data) => {
    toast.success('Opponent has joined the game!');
  };

  const handleCallNumber = (clickedNumber) => {
    if (!isMyTurn || gameStatus !== 'active') {
      toast.error("It's not your turn!");
      return;
    }

    // If a specific number was clicked, use that number
    let calledNumber;
    if (clickedNumber) {
      // Check if the clicked number is on the board
      const isOnBoard = myBoard.some(row => row.includes(clickedNumber));
      if (!isOnBoard) {
        toast.error('That number is not on your board!');
        return;
      }
      if (calledNumbers.includes(clickedNumber)) {
        toast.error('That number has already been called!');
        return;
      }
      calledNumber = clickedNumber;
         } else {
       // Generate a random number that hasn't been called
       const availableNumbers = [];
       for (let i = 1; i <= 25; i++) {
         if (!calledNumbers.includes(i)) {
           availableNumbers.push(i);
         }
       }
       
       if (availableNumbers.length === 0) {
         toast.error('No more numbers to call!');
         return;
       }
       
       calledNumber = availableNumbers[Math.floor(Math.random() * availableNumbers.length)];
     }
    
        const newCalledNumbers = [...calledNumbers, calledNumber];
    setCalledNumbers(newCalledNumbers);
    
    // Update completed lines count
    const newMyCompletedLines = countCompletedLines(myBoard, newCalledNumbers);
    setMyCompletedLines(newMyCompletedLines);
    
    // Switch turns
    setIsMyTurn(false);
    
    // Check for win condition
    if (checkWinCondition(newMyCompletedLines)) {
      setGameStatus('completed');
      updateGameStats(true, newMyCompletedLines);
      toast.success(`🎉 BINGO! You won with ${newMyCompletedLines} completed lines!`);
      return;
    }
    
    // Simulate opponent's turn after a short delay
    setTimeout(() => {
      // Generate another random number that hasn't been called
      const remainingNumbers = [];
      for (let i = 1; i <= 25; i++) {
        if (!newCalledNumbers.includes(i)) {
          remainingNumbers.push(i);
        }
      }
      
      if (remainingNumbers.length > 0) {
        const opponentNumber = remainingNumbers[Math.floor(Math.random() * remainingNumbers.length)];
        const updatedCalledNumbers = [...newCalledNumbers, opponentNumber];
        setCalledNumbers(updatedCalledNumbers);
        
        // Update opponent's completed lines count
        const newOpponentCompletedLines = countCompletedLines(opponentBoard, updatedCalledNumbers);
        setOpponentCompletedLines(newOpponentCompletedLines);
        
        // Check if opponent won
        if (checkWinCondition(newOpponentCompletedLines)) {
          setGameStatus('completed');
          updateGameStats(false, newMyCompletedLines);
          toast.error(`Computer won with ${newOpponentCompletedLines} completed lines! Better luck next time!`);
          return;
        }
        
        // Switch back to player's turn
        setIsMyTurn(true);
        toast.success(`Computer called number ${opponentNumber}`);
      }
    }, 1500);
  };

  const handleAcceptInvitation = () => {
    respondToInvitation(gameId, true);
    setShowInvitationModal(false);
  };

  const handleDeclineInvitation = () => {
    respondToInvitation(gameId, false);
    setShowInvitationModal(false);
    navigate('/');
  };

  const getOpponent = () => {
    if (!game) return null;
    return game.creator._id === user._id ? game.opponent : game.creator;
  };

  const countCompletedLines = (board, numbers) => {
    let completedLines = 0;
    
    // Check rows
    for (let i = 0; i < 5; i++) {
      if (board[i].every(num => numbers.includes(num))) {
        completedLines++;
      }
    }
    
    // Check columns
    for (let j = 0; j < 5; j++) {
      if (board.every(row => numbers.includes(row[j]))) {
        completedLines++;
      }
    }
    
    // Check main diagonal
    if ((numbers.includes(board[0][0])) &&
        (numbers.includes(board[1][1])) &&
        (numbers.includes(board[2][2])) &&
        (numbers.includes(board[3][3])) &&
        (numbers.includes(board[4][4]))) {
      completedLines++;
    }
    
    // Check anti-diagonal
    if ((numbers.includes(board[0][4])) &&
        (numbers.includes(board[1][3])) &&
        (numbers.includes(board[2][2])) &&
        (numbers.includes(board[3][1])) &&
        (numbers.includes(board[4][0]))) {
      completedLines++;
    }
    
    return completedLines;
  };

  const checkWinCondition = (completedLines) => {
    return completedLines >= 5;
  };

  const loadGameStats = () => {
    const savedStats = localStorage.getItem(`bingoStats_${user._id}`);
    if (savedStats) {
      setGameStats(JSON.parse(savedStats));
    }
  };

  const saveGameStats = (newStats) => {
    localStorage.setItem(`bingoStats_${user._id}`, JSON.stringify(newStats));
    setGameStats(newStats);
  };

  const updateGameStats = (isWinner, linesCompleted) => {
    const currentStats = gameStats;
    const newStats = {
      gamesPlayed: currentStats.gamesPlayed + 1,
      gamesWon: currentStats.gamesWon + (isWinner ? 1 : 0),
      gamesLost: currentStats.gamesLost + (isWinner ? 0 : 1),
      totalLinesCompleted: currentStats.totalLinesCompleted + linesCompleted,
      averageLinesPerGame: 0 // Will be calculated below
    };
    
    // Calculate average lines per game
    newStats.averageLinesPerGame = newStats.gamesPlayed > 0 
      ? Math.round((newStats.totalLinesCompleted / newStats.gamesPlayed) * 10) / 10 
      : 0;
    
    saveGameStats(newStats);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="text-center">
        <p className="text-white text-lg">Game not found</p>
        <button onClick={() => navigate('/')} className="btn-primary mt-4">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const opponent = getOpponent();
  const hasWon = checkWinCondition(myCompletedLines);

  return (
    <div className="space-y-6">
      {/* Game Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="flex items-center space-x-2 text-white hover:text-blue-200 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Back to Dashboard</span>
        </button>
        
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white">Bingo Game</h1>
          <p className="text-gray-200">
            vs {opponent?.username}
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-white">
            <Users className="h-5 w-5" />
            <span>2 Players</span>
          </div>
          {connected && (
            <div className="flex items-center space-x-2 text-green-400">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-sm">Connected</span>
            </div>
          )}
        </div>
      </div>

      {/* Game Status */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                <span className="text-white font-bold">
                  {user.username.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="font-medium">{user.username}</span>
              {isMyTurn && gameStatus === 'active' && (
                <span className="text-green-600 font-medium">(Your Turn)</span>
              )}
            </div>
            
            <div className="text-gray-400">vs</div>
            
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center">
                <span className="text-white font-bold">
                  {opponent?.username.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="font-medium">{opponent?.username}</span>
              {!isMyTurn && gameStatus === 'active' && (
                <span className="text-yellow-600 font-medium">(Opponent's Turn)</span>
              )}
            </div>
          </div>
          
                     <div className="flex items-center space-x-4">
             <div className="text-center">
               <div className="text-2xl font-bold text-blue-600">{myCompletedLines}/5</div>
               <div className="text-sm text-gray-600">Lines</div>
             </div>
             <div className="text-center">
               <div className="text-2xl font-bold text-red-600">{opponentCompletedLines}/5</div>
               <div className="text-sm text-gray-600">Lines</div>
             </div>
           </div>
        </div>
      </div>

      {/* Game Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                 {/* My Board */}
         <div className="lg:col-span-2">
           <div className="card">
             <h2 className="text-xl font-bold text-gray-900 mb-4">Your Board</h2>
                           <BingoBoard 
                board={myBoard} 
                calledNumbers={calledNumbers}
                isInteractive={isMyTurn && gameStatus === 'active'}
                onCallNumber={handleCallNumber}
                isWinner={hasWon}
                completedLines={myCompletedLines}
              />
             
                           {/* Call Number Button */}
              {isMyTurn && gameStatus === 'active' && (
                <div className="mt-6 text-center">
                  <button
                    onClick={() => handleCallNumber()}
                    className="btn-secondary text-lg px-8 py-3"
                  >
                    Call Random Number
                  </button>
                  <p className="text-sm text-gray-600 mt-2">
                    Or click on numbers on your board above
                  </p>
                </div>
              )}
           </div>
         </div>

        {/* Game Info */}
        <div className="space-y-6">
          {/* Called Numbers */}
          <CalledNumbers numbers={calledNumbers} />
          
          {/* Game Chat */}
          <GameChat gameId={gameId} />
        </div>
      </div>

      {/* Win Alert */}
      {hasWon && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 text-center max-w-md mx-4">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">BINGO!</h2>
            <p className="text-gray-600 mb-6">Congratulations! You won the game!</p>
            <button
              onClick={() => navigate('/')}
              className="btn-primary"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Invitation Modal */}
      {showInvitationModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Game Invitation
            </h3>
            <p className="text-gray-600 mb-6">
              {game.creator.username} has invited you to play Bingo. Do you want to accept?
            </p>
            <div className="flex space-x-3">
              <button
                onClick={handleDeclineInvitation}
                className="btn-danger flex-1 flex items-center justify-center space-x-2"
              >
                <XCircle className="h-4 w-4" />
                <span>Decline</span>
              </button>
              <button
                onClick={handleAcceptInvitation}
                className="btn-success flex-1 flex items-center justify-center space-x-2"
              >
                <CheckCircle className="h-4 w-4" />
                <span>Accept</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameRoom;
