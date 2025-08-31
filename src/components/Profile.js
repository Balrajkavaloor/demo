import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  User, 
  Trophy, 
  Gamepad2, 
  TrendingUp, 
  Calendar,
  Award,
  Target,
  BarChart3
} from 'lucide-react';

const Profile = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserStats();
    
    // Listen for real-time game completion updates
    if (socket) {
      socket.on('gameCompleted', (data) => {
        console.log('Profile: Game completed, updating stats:', data);
        // Refresh stats when game completes
        fetchUserStats();
      });
    }

    // Listen for window events from SocketContext
    const handleGameCompleted = (event) => {
      console.log('Profile: Window game completed event:', event.detail);
      // Refresh stats when game completes
      fetchUserStats();
    };

    window.addEventListener('gameCompleted', handleGameCompleted);
    
    return () => {
      if (socket) {
        socket.off('gameCompleted');
      }
      window.removeEventListener('gameCompleted', handleGameCompleted);
    };
  }, [socket]);

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchUserStats();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, []);

  const fetchUserStats = async () => {
    try {
      console.log('Profile: Fetching user stats...');
      const token = localStorage.getItem('accessToken');
      console.log('Profile: Token exists:', !!token);
      
      // Fetch real user stats from backend API (same as Dashboard)
      const response = await axios.get('/api/users/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('Profile: Backend response:', response.data);
      
      if (response.data) {
        const backendStats = response.data;
        
        // Use backend stats if available
        const realStats = {
          gamesPlayed: backendStats.gamesPlayed || 0,
          gamesWon: backendStats.gamesWon || 0,
          gamesLost: backendStats.gamesLost || 0,
          totalLinesCompleted: backendStats.totalLinesCompleted || 0,
          averageLinesPerGame: backendStats.averageLinesPerGame || 0,
          winRate: backendStats.winRate || 0,
          achievementLevel: backendStats.achievementLevel || 'Bingo Rookie'
        };
        
        console.log('Profile: Setting backend stats:', realStats);
        setStats(realStats);
      } else {
        // Fallback to localStorage if backend fails
        const savedStats = localStorage.getItem(`bingoStats_${user._id}`);
        let userStats = {
          gamesPlayed: 0,
          gamesWon: 0,
          gamesLost: 0,
          totalLinesCompleted: 0,
          averageLinesPerGame: 0
        };
        
        if (savedStats) {
          userStats = JSON.parse(savedStats);
        }

        const winRate = userStats.gamesPlayed > 0 
          ? ((userStats.gamesWon / userStats.gamesPlayed) * 100).toFixed(1) 
          : '0.0';

        const realStats = {
          gamesPlayed: userStats.gamesPlayed,
          gamesWon: userStats.gamesWon,
          gamesLost: userStats.gamesLost,
          totalLinesCompleted: userStats.totalLinesCompleted,
          averageLinesPerGame: userStats.averageLinesPerGame,
          winRate: winRate,
          achievementLevel: 'Bingo Rookie'
        };
        
        setStats(realStats);
      }
    } catch (error) {
      console.error('Profile: Error fetching user stats:', error);
      console.error('Profile: Error response:', error.response?.data);
      
      // Fallback to localStorage if API fails
      const savedStats = localStorage.getItem(`bingoStats_${user._id}`);
      let userStats = {
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        totalLinesCompleted: 0,
        averageLinesPerGame: 0
      };
      
      if (savedStats) {
        userStats = JSON.parse(savedStats);
      }

      const winRate = userStats.gamesPlayed > 0 
        ? ((userStats.gamesWon / userStats.gamesPlayed) * 100).toFixed(1) 
        : '0.0';

      const realStats = {
        gamesPlayed: userStats.gamesPlayed,
        gamesWon: userStats.gamesWon,
        gamesLost: userStats.gamesLost,
        totalLinesCompleted: userStats.totalLinesCompleted,
        averageLinesPerGame: userStats.averageLinesPerGame,
        winRate: winRate,
        achievementLevel: 'Bingo Rookie'
      };
      
      setStats(realStats);
    } finally {
      setLoading(false);
    }
  };

  const getAchievementLevel = () => {
    if (stats?.gamesWon >= 100) return { level: 'Bingo Master', color: 'text-purple-600', icon: '👑' };
    if (stats?.gamesWon >= 50) return { level: 'Bingo Expert', color: 'text-blue-600', icon: '🏆' };
    if (stats?.gamesWon >= 25) return { level: 'Bingo Pro', color: 'text-green-600', icon: '🥇' };
    if (stats?.gamesWon >= 10) return { level: 'Bingo Player', color: 'text-yellow-600', icon: '🥈' };
    return { level: 'Bingo Rookie', color: 'text-gray-600', icon: '🥉' };
  };

  const achievement = getAchievementLevel();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-white mb-2">
          Your Profile
        </h1>
        <p className="text-gray-200 text-lg mb-4">
          Track your progress and achievements
        </p>
        
        {/* Username and Details Display */}
        <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 inline-block">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center">
              <span className="text-white text-2xl font-bold">
                {user.username.charAt(0).toUpperCase()}
              </span>
            </div>
            
            <div className="text-left">
              <h2 className="text-2xl font-bold text-white mb-1">
                {user.username}
              </h2>
              <p className="text-gray-200 text-sm mb-2">{user.email}</p>
              <div className="flex items-center space-x-2">
                <span className="text-xl">{achievement.icon}</span>
                <span className={`font-medium text-white bg-black/20 px-2 py-1 rounded-full text-sm`}>
                  {achievement.level}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card text-center hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105 animate-fade-in">
          <div className="flex items-center justify-center mb-3">
            <Trophy className="h-6 w-6 text-yellow-500 animate-bounce" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{stats?.gamesWon || 0}</h3>
          <p className="text-gray-600 text-sm">Games Won</p>
        </div>
        
        <div className="card text-center hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105 animate-fade-in-delay">
          <div className="flex items-center justify-center mb-3">
            <Gamepad2 className="h-6 w-6 text-blue-500 animate-pulse" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{stats?.gamesPlayed || 0}</h3>
          <p className="text-gray-600 text-sm">Games Played</p>
        </div>
        
        <div className="card text-center hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105 animate-fade-in-delay-2">
          <div className="flex items-center justify-center mb-3">
            <Target className="h-6 w-6 text-green-500 animate-spin-slow" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{stats?.winRate || 0}%</h3>
          <p className="text-gray-600 text-sm">Win Rate</p>
        </div>
        
        <div className="card text-center hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105 animate-fade-in-delay-3">
          <div className="flex items-center justify-center mb-3">
            <TrendingUp className="h-6 w-6 text-purple-500 animate-pulse" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{stats?.totalLinesCompleted || 0}</h3>
          <p className="text-gray-600 text-sm">Lines Completed</p>
        </div>
      </div>

      {/* Enhanced Profile Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Achievement Showcase */}
        <div className="card bg-gradient-to-br from-yellow-50 to-orange-50 border-0 hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105">
          <div className="p-4">
            <div className="flex items-center space-x-2 mb-3">
              <Award className="h-6 w-6 text-orange-500 animate-bounce" />
              <h3 className="text-lg font-bold text-gray-900">Achievement Showcase</h3>
            </div>
            
            <div className="text-center p-4">
              <div className="w-16 h-16 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-3 animate-pulse">
                <span className="text-2xl">{achievement.icon}</span>
              </div>
              <h4 className={`text-base font-bold ${achievement.color} mb-2`}>
                {achievement.level}
              </h4>
              <p className="text-gray-600 text-xs">
                {stats?.gamesWon || 0} wins achieved
              </p>
              
              {/* Progress to next level */}
              <div className="mt-3">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Current Level</span>
                  <span>Next Level</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div 
                    className="bg-gradient-to-r from-yellow-400 to-orange-500 h-1.5 rounded-full transition-all duration-1000"
                    style={{ 
                      width: `${Math.min((stats?.gamesWon || 0) / 10 * 100, 100)}%` 
                    }}
                  ></div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {Math.max(0, 10 - (stats?.gamesWon || 0))} more wins to next level
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Insights */}
        <div className="card bg-gradient-to-br from-blue-50 to-indigo-50 border-0 hover:shadow-2xl transition-all duration-500 transform hover:rotate-y-180 hover:scale-105">
          <div className="p-4">
            <div className="flex items-center space-x-2 mb-3">
              <BarChart3 className="h-6 w-6 text-indigo-500 animate-pulse" />
              <h3 className="text-lg font-bold text-gray-900">Performance Insights</h3>
            </div>
            
            <div className="space-y-4">
              {/* Win Rate Chart */}
              <div className="bg-white rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">Win Rate</span>
                  <span className="text-lg font-bold text-indigo-600">{stats?.winRate || 0}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div 
                    className="bg-gradient-to-r from-blue-500 to-indigo-600 h-3 rounded-full transition-all duration-1000"
                    style={{ width: `${stats?.winRate || 0}%` }}
                  ></div>
                </div>
              </div>
              
              {/* Games Distribution */}
              <div className="bg-white rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">Games Distribution</span>
                  <span className="text-sm text-gray-500">Total: {stats?.gamesPlayed || 0}</span>
                </div>
                <div className="flex space-x-2">
                  <div className="flex-1 bg-green-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-green-600">{stats?.gamesWon || 0}</div>
                    <div className="text-xs text-green-600">Wins</div>
                  </div>
                  <div className="flex-1 bg-red-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-red-600">{stats?.gamesLost || 0}</div>
                    <div className="text-xs text-red-600">Losses</div>
                  </div>
                </div>
              </div>
              
              {/* Average Performance */}
              <div className="bg-white rounded-lg p-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-indigo-600 mb-1">
                    {stats?.averageLinesPerGame || 0}
                  </div>
                  <div className="text-sm text-gray-600">Average Lines per Game</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fun Stats & Milestones */}
      <div className="card bg-gradient-to-r from-purple-50 to-pink-50 border-0">
        <div className="text-center p-8">
          <h3 className="text-2xl font-bold text-gray-900 mb-6 animate-fade-in">
            🎉 Your Gaming Journey
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg p-4 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <div className="text-3xl font-bold text-purple-600 mb-2">
                {Math.floor((stats?.gamesPlayed || 0) / 10) * 10}
              </div>
              <div className="text-sm text-gray-600">Games Milestone</div>
            </div>
            <div className="bg-white rounded-lg p-4 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <div className="text-3xl font-bold text-pink-600 mb-2">
                {Math.floor((stats?.totalLinesCompleted || 0) / 50) * 50}
              </div>
              <div className="text-sm text-gray-600">Lines Milestone</div>
            </div>
            <div className="bg-white rounded-lg p-4 hover:shadow-lg transition-all duration-300 transform hover:scale-105">
              <div className="text-3xl font-bold text-indigo-600 mb-2">
                {Math.floor((stats?.winRate || 0) / 10) * 10}%
              </div>
              <div className="text-sm text-gray-600">Win Rate Milestone</div>
            </div>
          </div>
        </div>
      </div>

      {/* Member Since */}
      <div className="card text-center">
        <p className="text-gray-600">
          Member since {new Date(user.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </p>
      </div>
    </div>
  );
};

export default Profile;
