import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const { user, accessToken } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (user && accessToken) {
      // Connect to Socket.IO server (backend server)
      console.log('🔌 Attempting to connect to Socket.IO server...');
      console.log('🔑 Access token:', accessToken ? 'Present' : 'Missing');
      
      const newSocket = io('http://localhost:5000', {
        auth: {
          token: accessToken
        },
        transports: ['websocket', 'polling'],
        timeout: 20000,
        forceNew: true
      });

      newSocket.on('connect', () => {
        console.log('Connected to Socket.IO server');
        setConnected(true);
      });

      newSocket.on('disconnect', () => {
        console.log('Disconnected from Socket.IO server');
        setConnected(false);
      });

      newSocket.on('connect_error', (error) => {
        console.error('❌ Socket connection error:', error);
        console.error('Error details:', {
          message: error.message,
          description: error.description,
          context: error.context
        });
        toast.error(`Failed to connect to game server: ${error.message}`);
      });

      newSocket.on('error', (error) => {
        console.error('❌ Socket error:', error);
        toast.error(`Socket error: ${error.message}`);
      });

      setSocket(newSocket);

      return () => {
        newSocket.close();
      };
    }
  }, [user, accessToken]);

  const createRoom = (data) => {
    if (socket && connected) {
      socket.emit('createRoom', data);
    }
  };

  const joinRoom = (data) => {
    if (socket && connected) {
      socket.emit('joinRoom', data);
    }
  };

  const leaveRoom = (data) => {
    if (socket && connected) {
      socket.emit('leaveRoom', data);
    }
  };

  const startGame = (data) => {
    if (socket && connected) {
      socket.emit('startGame', data);
    }
  };

  const joinGame = (gameId) => {
    if (socket && connected) {
      socket.emit('join-game', gameId);
    }
  };

  const callNumber = (gameId, number) => {
    if (socket && connected) {
      socket.emit('call-number', { gameId, number });
    }
  };

  const sendInvitation = (opponentId, gameId) => {
    if (socket && connected) {
      socket.emit('send-invitation', { opponentId, gameId });
    }
  };

  const respondToInvitation = (gameId, accepted) => {
    if (socket && connected) {
      socket.emit('invitation-response', { gameId, accepted });
    }
  };

  const value = {
    socket,
    connected,
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    joinGame,
    callNumber,
    sendInvitation,
    respondToInvitation
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
