const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

// Require user service/model if it exists
// For now, using a mock implementation
const users = [
  {
    id: 'user1',
    username: 'admin',
    password: '$2a$10$YourHashedPasswordHere', // bcrypt hash
    role: 'admin',
    mspId: 'Org1MSP'
  },
  {
    id: 'user2',
    username: 'hospital',
    password: '$2a$10$AnotherHashedPassword',
    role: 'hospital',
    mspId: 'Org1MSP'
  },
  {
    id: 'user3',
    username: 'donor',
    password: '$2a$10$YetAnotherHashedPassword',
    role: 'donor',
    mspId: 'Org2MSP'
  }
];

/**
 * Authentication middleware
 */
exports.authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Attach user info to request
    req.user = decoded;
    
    logger.info('User authenticated', { userId: decoded.userId, role: decoded.role });
    
    next();
  } catch (error) {
    logger.error('Authentication failed', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

/**
 * Authorization middleware - check roles
 */
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      logger.warn('Authorization denied', { 
        userId: req.user.userId, 
        role: req.user.role, 
        requiredRoles: roles 
      });
      
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions'
      });
    }

    logger.info('Authorization granted', { userId: req.user.userId, role: req.user.role });
    next();
  };
};

/**
 * Check if user belongs to hospital MSP
 */
exports.requireHospitalMSP = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  // Check if user is hospital role
  if (req.user.role !== 'hospital') {
    return res.status(403).json({
      success: false,
      message: 'Only hospitals can create blood requests'
    });
  }

  // Check MSP ID
  const hospitalMSPs = ['Org1MSP', 'Org2MSP'];
  if (!hospitalMSPs.includes(req.user.mspId)) {
    return res.status(403).json({
      success: false,
      message: 'Invalid organization for this operation'
    });
  }

  next();
};

/**
 * Check if user belongs to donor MSP
 */
exports.requireDonorMSP = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  // Check if user is donor role
  if (req.user.role !== 'donor') {
    return res.status(403).json({
      success: false,
      message: 'Only donors can register and donate blood'
    });
  }

  next();
};

/**
 * Generate JWT token
 */
exports.generateToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

/**
 * Verify JWT token
 */
exports.verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

