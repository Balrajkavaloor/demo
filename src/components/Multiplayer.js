import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import toast from 'react-hot-toast';
import { 
  Plus, 
  Search, 
  Copy,
  Users,
  Crown,
  Play,
  X
} from 'lucide-react';

const Multiplayer = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  
  const [currentRoom, setCurrentRoom] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (socket) {
      // Listen for room events
      socket.on('roomCreated', handleRoomCreated);
      socket.on('roomJoined', handleRoomJoined);
      socket.on('playerJoined', handlePlayerJoined);
      socket.on('playerLeft', handlePlayerLeft);
      socket.on('gameStarted', handleGameStarted);
      socket.on('error', handleSocketError);

      return () => {
        socket.off('roomCreated');
        socket.off('roomJoined');
        socket.off('playerJoined');
        socket.off('playerLeft');
        socket.off('gameStarted');
        socket.off('error');
      };
    }
  }, [socket]);

  const handleCreateRoom = () => {
    if (!user) {
      toast.error('Please login to create a room');
      return;
    }
    
    setIsCreating(true);
    socket.emit('createRoom', {
      userId: user._id,
      username: user.username
    });
  };

  const handleJoinRoom = () => {
    if (!user) {
      toast.error('Please login to join a room');
        return;
      }

    if (!roomCode.trim()) {
      toast.error('Please enter a room code');
        return;
      }

    setIsJoining(true);
    socket.emit('joinRoom', {
      roomCode: roomCode.trim().toUpperCase(),
      userId: user._id,
      username: user.username
    });
  };

  const handleLeaveRoom = () => {
    if (currentRoom) {
      socket.emit('leaveRoom', { roomCode: currentRoom.roomCode });
      setCurrentRoom(null);
    }
  };

  const handleStartGame = () => {
    if (currentRoom && currentRoom.isHost) {
      socket.emit('startGame', { roomCode: currentRoom.roomCode });
    }
  };

  const copyInviteLink = () => {
    if (currentRoom) {
      const inviteLink = `${window.location.origin}/multiplayer?room=${currentRoom.roomCode}`;
      navigator.clipboard.writeText(inviteLink);
      toast.success('Invite link copied to clipboard!');
    }
  };

  const copyRoomCode = () => {
    if (currentRoom) {
      navigator.clipboard.writeText(currentRoom.roomCode);
      toast.success('Room code copied to clipboard!');
    }
  };

  // Socket event handlers
  const handleRoomCreated = (data) => {
    setIsCreating(false);
    setCurrentRoom({
      roomCode: data.roomCode,
      players: [{
        userId: user._id,
        username: user.username,
        isHost: true
      }],
      isHost: true,
      status: 'waiting'
    });
    toast.success(`Room created! Code: ${data.roomCode}`);
  };

  const handleRoomJoined = (data) => {
    setIsJoining(false);
    setCurrentRoom({
      roomCode: data.roomCode,
      players: data.players,
      isHost: false,
      status: data.status
    });
    setShowJoinModal(false);
    setRoomCode('');
    toast.success(`Joined room ${data.roomCode}!`);
  };

  const handlePlayerJoined = (data) => {
    if (currentRoom && data.roomCode === currentRoom.roomCode) {
      setCurrentRoom(prev => ({
        ...prev,
        players: data.players
      }));
      toast.success(`${data.username} joined the room!`);
    }
  };

  const handlePlayerLeft = (data) => {
    if (currentRoom && data.roomCode === currentRoom.roomCode) {
      setCurrentRoom(prev => ({
        ...prev,
        players: data.players
      }));
      toast.success(`${data.username} left the room`);
    }
  };

  const handleGameStarted = (data) => {
    if (currentRoom && data.roomCode === currentRoom.roomCode) {
    toast.success('Game is starting!');
    // Navigate to game after a short delay
    setTimeout(() => {
      navigate(`/game/${data.roomCode}`);
    }, 2000);
    }
  };

  const handleSocketError = (data) => {
    setIsCreating(false);
    setIsJoining(false);
    toast.error(data.message || 'An error occurred');
  };

  // Check for room code in URL on component mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam && user) {
      setRoomCode(roomParam.toUpperCase());
      setShowJoinModal(true);
    }
  }, [user]);

  if (currentRoom) {
    return (
      <div className="space-y-6">
        {/* Room Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-white mb-2">
            🎮 Room {currentRoom.roomCode}
          </h1>
          <p className="text-gray-200 text-lg">
            Waiting for players... ({currentRoom.players.length}/2)
          </p>
        </div>

        {/* Room Info Card */}
        <div className="card max-w-md mx-auto">
          <div className="text-center space-y-4">
            {/* Room Code */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Room Code
              </label>
              <div className="flex items-center justify-center space-x-2">
                <span className="text-3xl font-mono font-bold text-blue-600 bg-blue-50 px-4 py-2 rounded-lg">
                  {currentRoom.roomCode}
                </span>
                <button
                  onClick={copyRoomCode}
                  className="btn-secondary p-2"
                  title="Copy room code"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Invite Link */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Invite Link
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/multiplayer?room=${currentRoom.roomCode}`}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-sm"
                />
                <button
                  onClick={copyInviteLink}
                  className="btn-secondary p-2"
                  title="Copy invite link"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Players List */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Players
              </label>
              <div className="space-y-2">
                {currentRoom.players.map((player) => (
                  <div key={player.userId} className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded-lg">
                    <div className="flex items-center space-x-2">
                      {player.isHost && <Crown className="h-4 w-4 text-yellow-500" />}
                      <span className="font-medium">{player.username}</span>
                      {player.userId === user._id && <span className="text-blue-600 text-sm">(You)</span>}
                    </div>
                    {player.isHost && <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">Host</span>}
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3 pt-4">
              {currentRoom.isHost && currentRoom.players.length >= 2 && (
                <button
                  onClick={handleStartGame}
                  className="btn-primary flex-1 flex items-center justify-center space-x-2"
                >
                  <Play className="h-4 w-4" />
                  <span>Start Game</span>
                </button>
              )}
              
              <button
                onClick={handleLeaveRoom}
                className="btn-secondary flex-1 flex items-center justify-center space-x-2"
              >
                <X className="h-4 w-4" />
                <span>Leave Room</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-white mb-2">
          🎮 Multiplayer
        </h1>
        <p className="text-gray-200 text-lg mb-6">
          Create a room or join a friend's room to play Bingo together!
        </p>
        <div className="flex justify-center space-x-4">
          <button
            onClick={handleCreateRoom}
            disabled={isCreating}
            className="btn-primary flex items-center space-x-2 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>{isCreating ? 'Creating...' : 'Create Room'}</span>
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

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        <div className="card text-center">
          <div className="p-6">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Plus className="h-8 w-8 text-blue-600" />
          </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Create a Room</h3>
            <p className="text-gray-600">
              Start a new game and get a unique room code. Share it with a friend to play together!
            </p>
                  </div>
                </div>
                
        <div className="card text-center">
          <div className="p-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="h-8 w-8 text-green-600" />
                </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Join a Room</h3>
            <p className="text-gray-600">
              Enter a room code from a friend or click an invite link to join their game!
            </p>
            </div>
          </div>
        </div>

      {/* Join Room Modal */}
      {showJoinModal && (
        <div className="modal-overlay" onClick={() => setShowJoinModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Join Room</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Room Code
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-center text-lg font-mono"
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  autoFocus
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
                disabled={!roomCode.trim() || isJoining}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                {isJoining ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Multiplayer;
