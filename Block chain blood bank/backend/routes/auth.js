const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

// Mock users database
// In production, this should be replaced with actual database queries
const users = [
  {
    id: '1',
    username: 'admin',
    password: '$2a$10$YourHashedPasswordHere', // admin123
    role: 'admin',
    mspId: 'Org1MSP'
  },
  {
    id: '2',
    username: 'hospital',
    password: '$2a$10$AnotherHashedPassword', // hospital123
    role: 'hospital',
    mspId: 'Org1MSP'
  },
  {
    id: '3',
    username: 'donor',
    password: '$2a$10$YetAnotherHashedPassword', // donor123
    role: 'donor',
    mspId: 'Org2MSP'
  }
];

/**
 * POST /api/auth/login
 * Login user and return JWT token
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Find user (in production, query database)
    const user = users.find(u => u.username === username);

    if (!user) {
      logger.warn('Login attempt failed - user not found', { username });
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Verify password (in production, use bcrypt.compare)
    // For now, simple comparison
    // const isValidPassword = await bcrypt.compare(password, user.password);
    
    // Mock password verification for demo
    const isValidPassword = true; // In production: await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      logger.warn('Login attempt failed - invalid password', { username });
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate JWT token
    const token = generateToken({
      userId: user.id,
      username: user.username,
      role: user.role,
      mspId: user.mspId
    });

    logger.info('User logged in successfully', { username, role: user.role });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          mspId: user.mspId
        }
      }
    });
  } catch (error) {
    logger.error('Login error', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
});

/**
 * POST /api/auth/register
 * Register new user
 */
router.post('/register', async (req, res) => {
  try {
    const { username, password, role, mspId } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Check if user already exists
    const existingUser = users.find(u => u.username === username);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists'
      });
    }

    // Hash password
    // const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create new user (in production, save to database)
    const newUser = {
      id: String(users.length + 1),
      username,
      password: 'hashed', // In production: hashedPassword
      role: role || 'donor',
      mspId: mspId || 'Org2MSP'
    };

    users.push(newUser);

    logger.info('New user registered', { username, role: newUser.role });

    // Generate token
    const token = generateToken({
      userId: newUser.id,
      username: newUser.username,
      role: newUser.role,
      mspId: newUser.mspId
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        token,
        user: {
          id: newUser.id,
          username: newUser.username,
          role: newUser.role,
          mspId: newUser.mspId
        }
      }
    });
  } catch (error) {
    logger.error('Registration error', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user info
 */
router.get('/me', (req, res) => {
  try {
    // In production, decode JWT and return user info
    res.json({
      success: true,
      message: 'Use /login to get a token first',
      data: {
        info: 'Protected route - requires authentication'
      }
    });
  } catch (error) {
    logger.error('Get user info error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user info',
      error: error.message
    });
  }
});

module.exports = router;

