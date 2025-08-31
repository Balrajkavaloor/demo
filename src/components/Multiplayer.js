import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  Users, 
  Gamepad2, 
  Plus, 
  Search, 
  Lock, 
  Unlock,
  Crown,
  Play,
  Settings,
  MessageSquare,
  UserPlus,
  RefreshCw
} from 'lucide-react';

const Multiplayer = () => {
  const { user, accessToken } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  
  const [rooms, setRooms] = useState([]);
  const [myGames, setMyGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  
  // Create room form
  const [createForm, setCreateForm] = useState({
    roomName: '',
    maxPlayers: 4,
    gameType: 'public',
    password: '',
    gameSettings: {
      winPattern: 'line',
      autoStart: false,
      countdownDuration: 10
    }
  });

  // Join room form
  const [joinForm, setJoinForm] = useState({
    roomCode: '',
    password: ''
  });

  // Room settings
  const [roomSettings, setRoomSettings] = useState({
    maxPlayers: 4,
    gameSettings: {
      winPattern: 'line',
      autoStart: false,
      countdownDuration: 10
    }
  });

  useEffect(() => {
    fetchData();
    
    // Join user's active rooms
    if (socket) {
      socket.emit('joinRooms');
    }
  }, [socket]);

  useEffect(() => {
    if (socket) {
      // Listen for real-time updates
      socket.on('roomCreated', handleRoomCreated);
      socket.on('playerJoined', handlePlayerJoined);
      socket.on('playerLeft', handlePlayerLeft);
      socket.on('playerReadyStatusChanged', handlePlayerReadyStatusChanged);
      socket.on('gameStarted', handleGameStarted);
      socket.on('numberCalled', handleNumberCalled);
      socket.on('gameCompleted', handleGameCompleted);
      socket.on('newMessage', handleNewMessage);
      socket.on('roomSettingsUpdated', handleRoomSettingsUpdated);
      socket.on('error', handleSocketError);

      return () => {
        socket.off('roomCreated');
        socket.off('playerJoined');
        socket.off('playerLeft');
        socket.off('playerReadyStatusChanged');
        socket.off('gameStarted');
        socket.off('numberCalled');
        socket.off('gameCompleted');
        socket.off('newMessage');
        socket.off('roomSettingsUpdated');
        socket.off('error');
      };
    }
  }, [socket]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch public rooms
      const roomsResponse = await axios.get('/api/games/rooms', {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      
      if (roomsResponse.data.success) {
        setRooms(roomsResponse.data.rooms);
      }

      // Fetch user's active games
      const myGamesResponse = await axios.get('/api/games/my-games', {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });
      
      if (myGamesResponse.data.success) {
        setMyGames(myGamesResponse.data.games);
      }

    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    try {
      if (!createForm.roomName.trim()) {
        toast.error('Room name is required');
        return;
      }

      const response = await axios.post('/api/games/rooms', createForm, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success('Room created successfully!');
        setShowCreateModal(false);
        setCreateForm({
          roomName: '',
          maxPlayers: 4,
          gameType: 'public',
          password: '',
          gameSettings: {
            winPattern: 'line',
            autoStart: false,
            countdownDuration: 10
          }
        });
        
        // Navigate to the created room
        navigate(`/room/${response.data.room.roomCode}`);
      }
    } catch (error) {
      console.error('Error creating room:', error);
      toast.error(error.response?.data?.error || 'Failed to create room');
    }
  };

  const handleJoinRoom = async () => {
    try {
      if (!joinForm.roomCode.trim()) {
        toast.error('Room code is required');
        return;
      }

      const response = await axios.post(`/api/games/rooms/${joinForm.roomCode}/join`, {
        password: joinForm.password
      }, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success('Joined room successfully!');
        setShowJoinModal(false);
        setJoinForm({ roomCode: '', password: '' });
        
        // Navigate to the joined room
        navigate(`/room/${joinForm.roomCode}`);
      }
    } catch (error) {
      console.error('Error joining room:', error);
      toast.error(error.response?.data?.error || 'Failed to join room');
    }
  };

  const handleLeaveRoom = async (roomCode) => {
    try {
      const response = await axios.post(`/api/games/rooms/${roomCode}/leave`, {}, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success('Left room successfully');
        fetchData();
      }
    } catch (error) {
      console.error('Error leaving room:', error);
      toast.error('Failed to leave room');
    }
  };

  const handleSetReady = async (roomCode, isReady) => {
    try {
      const response = await axios.post(`/api/games/rooms/${roomCode}/ready`, {
        isReady
      }, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success(isReady ? 'You are ready!' : 'You are not ready');
        fetchData();
      }
    } catch (error) {
      console.error('Error setting ready status:', error);
      toast.error('Failed to set ready status');
    }
  };

  const handleStartGame = async (roomCode) => {
    try {
      const response = await axios.post(`/api/games/rooms/${roomCode}/start`, {}, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success('Game started!');
        navigate(`/game/${roomCode}`);
      }
    } catch (error) {
      console.error('Error starting game:', error);
      toast.error(error.response?.data?.error || 'Failed to start game');
    }
  };

  const handleUpdateSettings = async (roomCode) => {
    try {
      const response = await axios.put(`/api/games/rooms/${roomCode}/settings`, roomSettings, {
        headers: { 'Authorization': `Bearer ${accessToken}` }
      });

      if (response.data.success) {
        toast.success('Settings updated successfully');
        setShowSettingsModal(false);
        fetchData();
      }
    } catch (error) {
      console.error('Error updating settings:', error);
      toast.error('Failed to update settings');
    }
  };

  // Socket event handlers
  const handleRoomCreated = (data) => {
    setRooms(prev => [data.room, ...prev]);
  };

  const handlePlayerJoined = (data) => {
    // Update room data
    setRooms(prev => prev.map(room => 
      room.roomCode === data.roomCode 
        ? { ...room, playerCount: data.playerCount, isFull: data.isFull }
        : room
    ));
    
    setMyGames(prev => prev.map(game => 
      game.roomCode === data.roomCode 
        ? { ...game, playerCount: data.playerCount, isFull: data.isFull }
        : game
    ));
  };

  const handlePlayerLeft = (data) => {
    // Update room data
    setRooms(prev => prev.map(room => 
      room.roomCode === data.roomCode 
        ? { ...room, playerCount: data.playerCount, isFull: data.isFull }
        : room
    ));
    
    setMyGames(prev => prev.map(game => 
      game.roomCode === data.roomCode 
        ? { ...game, playerCount: data.playerCount, isFull: data.isFull }
        : game
    ));
  };

  const handlePlayerReadyStatusChanged = (data) => {
    // Update player ready status
    setMyGames(prev => prev.map(game => 
      game.roomCode === data.roomCode 
        ? {
            ...game,
            players: game.players.map(player => 
              player.user._id === data.userId 
                ? { ...player, isReady: data.isReady }
                : player
            )
          }
        : game
    ));
  };

  const handleGameStarted = (data) => {
    toast.success('Game is starting!');
    // Navigate to game after a short delay
    setTimeout(() => {
      navigate(`/game/${data.roomCode}`);
    }, 2000);
  };

  const handleNumberCalled = (data) => {
    // Handle number called event
    console.log('Number called:', data);
  };

  const handleGameCompleted = (data) => {
    toast.success(`Game completed! Winner: ${data.winnerUsername}`);
    fetchData();
  };

  const handleNewMessage = (data) => {
    // Handle new chat message
    console.log('New message:', data);
  };

  const handleRoomSettingsUpdated = (data) => {
    toast.success(`Room settings updated by ${data.updatedBy}`);
    fetchData();
  };

  const handleSocketError = (data) => {
    toast.error(data.message);
  };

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
          🎮 Multiplayer Rooms
        </h1>
        <p className="text-gray-200 text-lg mb-6">
          Create rooms, join friends, and play Bingo together in real-time!
        </p>
        <div className="flex justify-center space-x-4">
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create Room</span>
          </button>
          <button
            onClick={() => setShowJoinModal(true)}
            className="btn-secondary flex items-center space-x-2"
          >
            <Search className="h-4 w-4" />
            <span>Join Room</span>
          </button>
        </div>
      </div>

      {/* My Active Games */}
      {myGames.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">My Active Games</h2>
            <button
              onClick={fetchData}
              className="btn-secondary flex items-center space-x-2"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {myGames.map((game) => (
              <div key={game._id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-gray-900 text-sm truncate">{game.roomName}</h3>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    game.status === 'waiting' ? 'bg-yellow-100 text-yellow-800' :
                    game.status === 'starting' ? 'bg-blue-100 text-blue-800' :
                    'bg-green-100 text-green-800'
                  }`}>
                    {game.status}
                  </span>
                </div>
                
                <div className="text-xs text-gray-600 mb-2 space-y-1">
                  <p>Code: <span className="font-mono font-bold">{game.roomCode}</span></p>
                  <p>Players: {game.playerCount}/{game.maxPlayers}</p>
                  <p>By: {game.creator.username}</p>
                </div>

                <div className="space-y-1 mb-3">
                  {game.players.map((player) => (
                    <div key={player.user._id} className="flex items-center justify-between">
                      <div className="flex items-center space-x-1">
                        {player.isHost && <Crown className="h-3 w-3 text-yellow-500" />}
                        <span className="text-xs font-medium truncate">
                          {player.username}
                        </span>
                      </div>
                      <span className={`px-1 py-0.5 rounded-full text-xs ${
                        player.isReady ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {player.isReady ? 'Ready' : 'Not Ready'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex space-x-1">
                  {game.players.find(p => p.user._id === user._id)?.isHost && (
                    <button
                      onClick={() => handleStartGame(game.roomCode)}
                      disabled={!game.players.every(p => p.isReady) || game.players.length < 2}
                      className="btn-primary flex-1 text-xs py-1 px-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Start
                    </button>
                  )}
                  
                  {!game.players.find(p => p.user._id === user._id)?.isReady ? (
                    <button
                      onClick={() => handleSetReady(game.roomCode, true)}
                      className="btn-secondary flex-1 text-xs py-1 px-2"
                    >
                      Ready
                    </button>
                  ) : (
                    <button
                      onClick={() => handleSetReady(game.roomCode, false)}
                      className="btn-secondary flex-1 text-xs py-1 px-2"
                    >
                      Not Ready
                    </button>
                  )}
                  
                  <button
                    onClick={() => handleLeaveRoom(game.roomCode)}
                    className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs"
                  >
                    Leave
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Public Rooms */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Public Rooms</h2>
          <button
            onClick={fetchData}
            className="btn-secondary flex items-center space-x-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </button>
        </div>
        
        {rooms.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No public rooms available. Create one!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <div key={room._id} className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-900">{room.roomName}</h3>
                  <div className="flex items-center space-x-2">
                    {room.gameType === 'private' && <Lock className="h-4 w-4 text-gray-500" />}
                    {room.gameType === 'public' && <Unlock className="h-4 w-4 text-green-500" />}
                  </div>
                </div>
                
                <div className="text-sm text-gray-600 mb-3">
                  <p>Room Code: <span className="font-mono font-bold">{room.roomCode}</span></p>
                  <p>Players: {room.playerCount}/{room.maxPlayers}</p>
                  <p>Created by: {room.creator.username}</p>
                  <p>Win Pattern: {room.gameSettings?.winPattern || 'line'}</p>
                </div>

                <div className="space-y-2 mb-4">
                  {room.players.map((player) => (
                    <div key={player.user._id} className="flex items-center space-x-2">
                      {player.isHost && <Crown className="h-3 w-3 text-yellow-500" />}
                      <span className="text-sm font-medium">
                        {player.username}
                      </span>
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        player.isReady ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {player.isReady ? 'Ready' : 'Not Ready'}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => {
                    if (room.gameType === 'private') {
                      setJoinForm({ roomCode: room.roomCode, password: '' });
                      setShowJoinModal(true);
                    } else {
                      setJoinForm({ roomCode: room.roomCode, password: '' });
                      handleJoinRoom();
                    }
                  }}
                  disabled={room.isFull}
                  className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {room.isFull ? 'Room Full' : 'Join Room'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Create New Room</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Room Name *
                </label>
                <input
                  type="text"
                  value={createForm.roomName}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, roomName: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter room name"
                  maxLength={50}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Players
                </label>
                <select
                  value={createForm.maxPlayers}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, maxPlayers: parseInt(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={2}>2 Players</option>
                  <option value={3}>3 Players</option>
                  <option value={4}>4 Players</option>
                  <option value={6}>6 Players</option>
                  <option value={8}>8 Players</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Room Type
                </label>
                <select
                  value={createForm.gameType}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, gameType: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </div>

              {createForm.gameType === 'private' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={createForm.password}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter password"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Win Pattern
                </label>
                <select
                  value={createForm.gameSettings.winPattern}
                  onChange={(e) => setCreateForm(prev => ({ 
                    ...prev, 
                    gameSettings: { ...prev.gameSettings, winPattern: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="line">Line (5 in a row)</option>
                  <option value="full">Full Card</option>
                  <option value="corners">Corners</option>
                  <option value="diagonal">Diagonal</option>
                </select>
              </div>
            </div>

            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateRoom}
                className="btn-primary flex-1"
                disabled={!createForm.roomName.trim()}
              >
                Create Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Room Modal */}
      {showJoinModal && (
        <div className="modal-overlay" onClick={() => setShowJoinModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Join Room</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Room Code *
                </label>
                <input
                  type="text"
                  value={joinForm.roomCode}
                  onChange={(e) => setJoinForm(prev => ({ ...prev, roomCode: e.target.value.toUpperCase() }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter 6-digit room code"
                  maxLength={6}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password (if private)
                </label>
                <input
                  type="password"
                  value={joinForm.password}
                  onChange={(e) => setJoinForm(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter password"
                />
              </div>
            </div>

            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => setShowJoinModal(false)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                className="btn-primary flex-1"
                disabled={!joinForm.roomCode.trim()}
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Multiplayer;
