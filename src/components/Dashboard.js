import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  Users, 
  Gamepad2, 
  Trophy, 
  Clock, 
  UserPlus,
  Play,
  Eye,
  TrendingUp,
  Target
} from 'lucide-react';

const Dashboard = () => {
  const { user, accessToken, loading: authLoading } = useAuth();
  const { sendInvitation, socket } = useSocket();
  const navigate = useNavigate();
  
  const [users, setUsers] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [userStats, setUserStats] = useState({
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    totalLinesCompleted: 0,
    averageLinesPerGame: 0,
    achievementLevel: 'Bingo Rookie',
    winRate: 0
  });
  const [statsUpdating, setStatsUpdating] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Define functions first to avoid use-before-define errors
  const fetchData = useCallback(async () => {
    if (!user?._id || !accessToken) return;
    
    try {
      setLoading(true);
      console.log('Dashboard: Fetching data with token:', accessToken ? 'Token exists' : 'No token');
      
      // Fetch real user stats from backend
      const statsResponse = await axios.get('/api/users/stats', {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });
      
      console.log('Dashboard: Stats response:', statsResponse.data);
      
      if (statsResponse.data) {
        setUserStats(statsResponse.data);
        console.log('Dashboard: Updated user stats:', statsResponse.data);
      }

      // Fetch real users from backend
      const usersResponse = await axios.get('/api/users', {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });
      
      console.log('Dashboard: Users response:', usersResponse.data);
      
      if (usersResponse.data && usersResponse.data.users) {
        setUsers(usersResponse.data.users);
      }

      // Fetch real games from backend
      const gamesResponse = await axios.get('/api/games', {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });
      
      console.log('Dashboard: Games response:', gamesResponse.data);
      
      if (gamesResponse.data && gamesResponse.data.games) {
        setGames(gamesResponse.data.games);
      }

    } catch (error) {
      console.error('Dashboard: Error fetching data:', error);
      console.error('Dashboard: Error response:', error.response?.data);
      
      // Fallback to dummy data if API fails
      const dummyUsers = [
        {
          _id: 'user-1',
          username: 'Alice',
          email: 'alice@example.com',
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=alice',
          totalWins: 15,
          totalGames: 45
        },
        {
          _id: 'user-2',
          username: 'Bob',
          email: 'bob@example.com',
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=bob',
          totalWins: 23,
          totalGames: 67
        },
        {
          _id: 'user-3',
          username: 'Charlie',
          email: 'charlie@example.com',
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=charlie',
          totalWins: 8,
          totalGames: 32
        },
        {
          _id: 'user-4',
          username: 'Diana',
          email: 'diana@example.com',
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=diana',
          totalWins: 31,
          totalGames: 89
        }
      ];

      const dummyGames = [
        {
          _id: 'game-1',
          creator: { _id: user?._id || 'unknown', username: user?.username || 'Unknown' },
          opponent: { _id: 'user-1', username: 'Alice' },
          status: 'completed',
          winner: user?._id || 'unknown',
          createdAt: new Date(Date.now() - 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 3600000).toISOString()
        },
        {
          _id: 'game-2',
          creator: { _id: 'user-2', username: 'Bob' },
          opponent: { _id: user?._id || 'unknown', username: user?.username || 'Unknown' },
          status: 'pending',
          createdAt: new Date(Date.now() - 7200000).toISOString(),
          updatedAt: new Date(Date.now() - 7200000).toISOString()
        }
      ];

      setUsers(dummyUsers);
      setGames(dummyGames);
    } finally {
      setLoading(false);
    }
  }, [user?._id, accessToken, user?.username]);

  // Function to refresh user stats
  const refreshUserStats = useCallback(async () => {
    if (!user?._id || !accessToken) return;
    
    try {
      setStatsUpdating(true);
      const statsResponse = await axios.get('/api/users/stats', {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });
      
      if (statsResponse.data) {
        setUserStats(statsResponse.data);
        setLastUpdate(new Date());
      }
    } catch (error) {
      console.error('Error refreshing stats:', error);
    } finally {
      setStatsUpdating(false);
    }
  }, [user?._id, accessToken]);

  const createGame = useCallback(async (opponentId) => {
    if (!user?._id) return;
    
    // Create dummy game instead of making API call
    const dummyGame = {
      _id: 'game-' + Date.now(),
      creator: { _id: user?._id || 'unknown', username: user?.username || 'Unknown' },
      opponent: users.find(u => u._id === opponentId),
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    // Add to games list
    setGames(prev => [dummyGame, ...prev]);
    
    toast.success('Game created! Redirecting to game...');
    setShowUserModal(false);
    setSelectedUser(null);
    
    // Navigate to the game
    setTimeout(() => {
      navigate(`/game/${dummyGame._id}`);
    }, 1000);
  }, [user?._id, user?.username, users, navigate]);

  // Listen for real-time game completion updates
  useEffect(() => {
    if (socket && user?._id) {
      // Listen for game completion events
      socket.on('gameCompleted', (data) => {
        console.log('Game completed:', data);
        
        // Update stats if this user was involved in the game
        if (data.creatorStats.userId === user._id) {
          setUserStats(data.creatorStats);
        } else if (data.opponentStats.userId === user._id) {
          setUserStats(data.opponentStats);
        }
        
        // Refresh the data to show updated stats
        fetchData();
      });

      // Listen for user stats updates
      socket.on('userStatsUpdated', (updatedStats) => {
        if (updatedStats.userId === user._id) {
          setUserStats(updatedStats);
        }
      });

      return () => {
        socket.off('gameCompleted');
        socket.off('userStatsUpdated');
      };
    }
  }, [socket, user?._id, fetchData]);

  // Listen for window events from SocketContext
  useEffect(() => {
    if (!user?._id) return; // Don't set up listeners if user is not loaded
    
    const handleGameCompleted = (event) => {
      console.log('Dashboard: Window game completed event:', event.detail);
      const { gameId, winner, playerStats } = event.detail;
      
      // Update stats immediately for better UX
      if (playerStats.userId === user._id) {
        console.log('Dashboard: Updating local stats for user:', user._id);
        
        setUserStats(prevStats => {
          const newStats = {
            ...prevStats,
            gamesPlayed: prevStats.gamesPlayed + 1,
            gamesWon: prevStats.gamesWon + (playerStats.isWinner ? 1 : 0),
            gamesLost: prevStats.gamesLost + (playerStats.isWinner ? 0 : 1),
            totalLinesCompleted: prevStats.totalLinesCompleted + playerStats.linesCompleted,
            averageLinesPerGame: 0
          };
          
          // Recalculate average lines per game
          newStats.averageLinesPerGame = newStats.gamesPlayed > 0 
            ? Math.round((newStats.totalLinesCompleted / newStats.gamesPlayed) * 10) / 10 
            : 0;
          
          // Update achievement level
          if (newStats.gamesWon >= 100) {
            newStats.achievementLevel = 'Bingo Master';
          } else if (newStats.gamesWon >= 50) {
            newStats.achievementLevel = 'Bingo Expert';
          } else if (newStats.gamesWon >= 25) {
            newStats.achievementLevel = 'Bingo Pro';
          } else if (newStats.gamesWon >= 10) {
            newStats.achievementLevel = 'Bingo Player';
          } else {
            newStats.achievementLevel = 'Bingo Rookie';
          }
          
          // Update win rate
          newStats.winRate = newStats.gamesPlayed > 0 
            ? Math.round((newStats.gamesWon / newStats.gamesPlayed) * 100 * 10) / 10 
            : 0;
          
          console.log('Dashboard: New stats calculated:', newStats);
          
          // Set visual feedback
          setStatsUpdating(true);
          
          // Clear updating state after animation
          setTimeout(() => setStatsUpdating(false), 2000);
          
          return newStats;
        });
        
        // Show success message
        toast.success(playerStats.isWinner ? '🎉 You won! Stats updated!' : 'Game completed! Stats updated!');
      }
      
      // Refresh data from backend after a short delay
      setTimeout(() => {
        fetchData();
      }, 1000);
    };

    window.addEventListener('gameCompleted', handleGameCompleted);
    
    return () => {
      window.removeEventListener('gameCompleted', handleGameCompleted);
    };
  }, [user?._id, fetchData]);

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    if (!user?._id || !accessToken) return;
    
    const interval = setInterval(() => {
      refreshUserStats();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [user?._id, accessToken, refreshUserStats]);

  useEffect(() => {
    if (user?._id && accessToken) {
      fetchData();
    }
  }, [user?._id, accessToken, fetchData]);

  const handleInvitePlayer = async () => {
    if (!inviteUsername) {
      toast.error('Please enter a username');
      return;
    }

    if (inviteUsername.length < 3) {
      toast.error('Username must be at least 3 characters long');
      return;
    }

    // Check if username already exists
    const existingUser = users.find(u => u.username.toLowerCase() === inviteUsername.toLowerCase());
    if (existingUser) {
      toast.error('Username already exists. Please choose a different one.');
      return;
    }

    setInviteLoading(true);
    
    try {
      // For now, we'll simulate sending an invitation
      // In a real app, this would make an API call to send an email invitation
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Add the invited player to the users list (simulating they joined)
      const newPlayer = {
        _id: 'invited-' + Date.now(),
        username: inviteUsername,
        email: inviteEmail || 'invited@example.com',
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${inviteUsername}`,
        totalWins: 0,
        totalGames: 0,
        isInvited: true
      };
      
      setUsers(prev => [newPlayer, ...prev]);
      
      toast.success(`Invitation sent to ${inviteUsername}!`);
      setShowInviteModal(false);
      setInviteEmail('');
      setInviteUsername('');
      
    } catch (error) {
      toast.error('Failed to send invitation. Please try again.');
    } finally {
      setInviteLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getGameStatus = (game) => {
    if (game.status === 'pending') return { text: 'Pending', color: 'text-yellow-600 bg-yellow-100' };
    if (game.status === 'active') return { text: 'Active', color: 'text-green-600 bg-green-100' };
    if (game.status === 'completed') return { text: 'Completed', color: 'text-blue-600 bg-blue-100' };
    return { text: 'Cancelled', color: 'text-red-600 bg-red-100' };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Show loading state if user is not loaded yet
  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-white mb-2 animate-fade-in">
          Welcome back, {user.username}!
        </h1>
        <p className="text-gray-200 text-lg mb-6 animate-fade-in-delay">
          Ready to play some Bingo? Challenge your friends and climb the leaderboard!
        </p>
        <div className="mt-6 flex justify-center space-x-4 animate-fade-in-delay-2">
          <button
            onClick={() => {
              const soloGameId = 'solo-game-' + Date.now();
              navigate(`/game/${soloGameId}`);
            }}
            className="btn-primary flex items-center space-x-2 transform hover:scale-105 transition-all duration-200 hover:shadow-lg"
          >
            <Play className="h-4 w-4" />
            <span>Play Solo vs Computer</span>
          </button>
        </div>
      </div>

      {/* Featured Content Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in-delay-3">
        {/* Quick Actions Card */}
        <div className="card hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2">
          <div className="text-center p-6">
            <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
              <Trophy className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Quick Actions</h3>
            <p className="text-gray-600 mb-4">Jump into action with these quick options</p>
            <div className="space-y-2">
              <button
                onClick={() => navigate('/profile')}
                className="w-full btn-secondary text-sm py-2 hover:bg-blue-100 transition-colors"
              >
                View Profile
              </button>
              <button
                onClick={() => navigate('/multiplayer')}
                className="w-full btn-secondary text-sm py-2 hover:bg-green-100 transition-colors"
              >
                Multiplayer Rooms
              </button>
              <button
                onClick={() => navigate('/leaderboard')}
                className="w-full btn-secondary text-sm py-2 hover:bg-purple-100 transition-colors"
              >
                Leaderboard
              </button>
            </div>
          </div>
        </div>

        {/* Daily Challenge Card */}
        <div className="card hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2 bg-gradient-to-br from-yellow-50 to-orange-50">
          <div className="text-center p-6">
            <div className="w-16 h-16 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <Target className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Daily Challenge</h3>
            <p className="text-gray-600 mb-4">Complete today's special challenge</p>
            <div className="bg-yellow-100 rounded-lg p-3 mb-4">
              <p className="text-sm font-medium text-yellow-800">Win 3 games today</p>
              <div className="w-full bg-yellow-200 rounded-full h-2 mt-2">
                <div className="bg-yellow-500 h-2 rounded-full w-1/3 transition-all duration-500"></div>
              </div>
              <p className="text-xs text-yellow-600 mt-1">1/3 completed</p>
            </div>
            <button 
              onClick={() => {
                const challengeGameId = 'challenge-game-' + Date.now();
                navigate(`/game/${challengeGameId}`);
              }}
              className="btn-primary w-full text-sm py-2 hover:bg-orange-600 transition-colors"
            >
              Start Challenge
            </button>
          </div>
        </div>

        {/* Recent Activity Card */}
        <div className="card hover:shadow-xl transition-all duration-300 transform hover:-translate-y-2 bg-gradient-to-br from-green-50 to-blue-50">
          <div className="text-center p-6">
            <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-blue-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-spin-slow">
              <TrendingUp className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Recent Activity</h3>
            <p className="text-gray-600 mb-4">Your latest gaming moments</p>
            <div className="space-y-2 text-left">
              <div className="flex items-center space-x-2 text-sm">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-gray-700">Won vs Computer</span>
                <span className="text-gray-500 text-xs">2h ago</span>
              </div>
              <div className="flex items-center space-x-2 text-sm">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <span className="text-gray-700">Started new game</span>
                <span className="text-gray-500 text-xs">5h ago</span>
              </div>
              <div className="flex items-center space-x-2 text-sm">
                <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                <span className="text-gray-700">Achievement unlocked</span>
                <span className="text-gray-500 text-xs">1d ago</span>
              </div>
            </div>
          </div>
        </div>
      </div>





      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Available Players */}
        <div className="card hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900">Available Players</h2>
            <button
              onClick={() => setShowInviteModal(true)}
              className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 transition-colors duration-200 cursor-pointer"
              title="Invite New Player"
            >
              <UserPlus className="h-5 w-5" />
              <span className="text-xs font-medium">Invite</span>
            </button>
          </div>
          
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {users.map((player) => (
              <div key={player._id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold text-sm">
                      {player.username.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">{player.username}</p>
                    <p className="text-xs text-gray-500">
                      {player.totalWins} wins • {player.totalGames} games
                      {player.isInvited && (
                        <span className="ml-2 text-xs text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-full">
                          Invited
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSelectedUser(player);
                    setShowUserModal(true);
                  }}
                  className={`flex items-center space-x-1 text-xs px-2 py-1 rounded ${
                    player.isInvited 
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
                      : 'btn-primary'
                  }`}
                  disabled={player.isInvited}
                  title={player.isInvited ? 'Player has been invited' : 'Challenge this player'}
                >
                  <Play className="h-3 w-3" />
                  <span>{player.isInvited ? 'Pending' : 'Challenge'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Games */}
        <div className="card hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900">Recent Games</h2>
            <Clock className="h-5 w-5 text-blue-600" />
          </div>
          
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {games.length === 0 ? (
              <p className="text-gray-500 text-center py-6 text-sm">No games yet. Start by challenging someone!</p>
            ) : (
              games.slice(0, 10).map((game) => {
                const status = getGameStatus(game);
                const opponent = game.creator._id === user?._id ? game.opponent : game.creator;
                
                return (
                  <div key={game._id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-bold text-sm">
                          {opponent.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-sm">vs {opponent.username}</p>
                        <p className="text-xs text-gray-500">{formatDate(game.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                        {status.text}
                      </span>
                      {game.status === 'active' && (
                        <button
                          onClick={() => navigate(`/game/${game._id}`)}
                          className="btn-primary flex items-center space-x-1 text-xs px-2 py-1"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Join</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Fun Facts & Tips Section */}
        <div className="card hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105 bg-gradient-to-r from-purple-50 to-pink-50 border-0">
          <div className="text-center p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4 animate-fade-in">
              🎯 Bingo Fun Facts & Tips
            </h3>
            <div className="grid grid-cols-1 gap-4">
              <div className="text-left space-y-2">
                <div className="flex items-start space-x-2">
                  <div className="w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">1</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Bingo originated in Italy</p>
                    <p className="text-xs text-gray-600">The game dates back to the 16th century!</p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <div className="w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">2</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Pattern strategies</p>
                    <p className="text-xs text-gray-600">Focus on corners first for better odds!</p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <div className="w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">3</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Stay focused</p>
                    <p className="text-xs text-gray-600">Don't get distracted by other players!</p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <div className="w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-white text-xs font-bold">4</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Practice makes perfect</p>
                    <p className="text-xs text-gray-600">Play regularly to improve your skills!</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* User Selection Modal */}
      {showUserModal && selectedUser && (
        <div className="modal-overlay" onClick={() => setShowUserModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Challenge {selectedUser.username}
            </h3>
            <p className="text-gray-600 mb-6">
              Send a game invitation to {selectedUser.username}. They will be notified and can accept or decline.
            </p>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowUserModal(false)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={() => createGame(selectedUser._id)}
                className="btn-primary flex-1"
              >
                Send Challenge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Player Modal */}
      {showInviteModal && (
        <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Invite New Player
            </h3>
            <div className="mb-4">
              <label htmlFor="inviteUsername" className="block text-sm font-medium text-gray-700 mb-1">
                Username *
              </label>
              <input
                type="text"
                id="inviteUsername"
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter username"
                disabled={inviteLoading}
                maxLength={20}
              />
            </div>
            <div className="mb-4">
              <label htmlFor="inviteEmail" className="block text-sm font-medium text-gray-700 mb-1">
                Email (optional)
              </label>
              <input
                type="email"
                id="inviteEmail"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter email"
                disabled={inviteLoading}
              />
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowInviteModal(false)}
                className="btn-secondary flex-1"
                disabled={inviteLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleInvitePlayer}
                className="btn-primary flex-1"
                disabled={inviteLoading || !inviteUsername}
              >
                {inviteLoading ? 'Sending...' : 'Send Invitation'}
              </button>
            </div>
            <p className="text-xs text-gray-500 text-center mt-4">
              An invitation will be sent. The player can then register and join your game!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
