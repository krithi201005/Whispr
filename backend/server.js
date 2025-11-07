// server.js - Complete Backend with Analytics
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const app = express();

app.use(express.json());
app.use(cors());

// Generate anonymous ID (one-way hash)
function generateAnonymousId(email) {
  return crypto.createHash('sha256').update(email + 'SALT_SECRET_KEY').digest('hex').substring(0, 12).toUpperCase();
}

// Generate student display code
function generateStudentCode() {
  return 'VIT' + Math.random().toString(36).substr(2, 8).toUpperCase();
}

// Open DB
const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) console.error('Failed to open DB:', err);
  else console.log('✓ Opened database ./database.sqlite');
});

// Create tables with voting functionality
db.serialize(() => {
  console.log('Creating database tables...');

  // Users table - Identity database (secure)
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    anonymous_id TEXT UNIQUE NOT NULL,
    student_code TEXT UNIQUE NOT NULL,
    role TEXT DEFAULT 'student',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => { 
    if (err) console.error('✗ Create users error:', err);
    else console.log('✓ Users table ready');
  });

  // Complaints table with public visibility and vote count
  db.run(`CREATE TABLE IF NOT EXISTS complaints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    anonymous_id TEXT NOT NULL,
    student_code TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT DEFAULT 'Received',
    comments TEXT DEFAULT '',
    is_public INTEGER DEFAULT 0,
    vote_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => { 
    if (err) console.error('✗ Create complaints error:', err);
    else console.log('✓ Complaints table ready (with is_public and vote_count)');
  });

  // Votes table to track who voted for what (prevents duplicate voting)
  db.run(`CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    complaint_id INTEGER NOT NULL,
    voter_anonymous_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(complaint_id, voter_anonymous_id),
    FOREIGN KEY (complaint_id) REFERENCES complaints(id)
  )`, (err) => { 
    if (err) console.error('✗ Create votes error:', err);
    else console.log('✓ Votes table ready (prevents duplicate voting)');
  });

  // Create default admin if not exists
  const adminEmail = 'admin@vit.ac.in';
  const adminPassword = '05Rx234ABdA';
  
  db.get('SELECT * FROM users WHERE email = ?', [adminEmail], (err, row) => {
    if (!row) {
      bcrypt.hash(adminPassword, 10, (err, hash) => {
        if (err) {
          console.error('Error creating admin:', err);
          return;
        }
        const adminAnonymousId = generateAnonymousId(adminEmail);
        const adminCode = 'ADMIN001';
        db.run(
          'INSERT INTO users (email, password_hash, anonymous_id, student_code, role) VALUES (?, ?, ?, ?, ?)',
          [adminEmail, hash, adminAnonymousId, adminCode, 'admin'],
          (err) => {
            if (err) console.error('Failed to create admin:', err);
            else console.log('✓ Default admin created: admin@vit.ac.in / 05Rx234ABdA');
          }
        );
      });
    } else {
      console.log('✓ Admin account already exists');
    }
  });
});

// ==================== AUTHENTICATION ENDPOINTS ====================

// Check if user exists
app.post('/check-user', (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const isAdmin = email === 'admin@vitstudent.ac.in';
  const isValidStudent = email.endsWith('@vitstudent.ac.in');
  
  if (!isAdmin && !isValidStudent) {
    return res.status(400).json({ error: 'Please use your @vitstudent.ac.in email' });
  }

  db.get('SELECT email, role FROM users WHERE email = ?', [email], (err, row) => {
    if (err) {
      console.error('DB error checking user:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.json({ 
      exists: !!row,
      role: row ? row.role : null
    });
  });
});

// Register new user
app.post('/register', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  if (email !== 'admin@vitstudent.ac.in' && !email.endsWith('@vitstudent.ac.in')) {
    return res.status(400).json({ error: 'Please use your @vitstudent.ac.in email' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  db.get('SELECT email FROM users WHERE email = ?', [email], async (err, row) => {
    if (err) {
      console.error('DB error checking existing user:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (row) {
      return res.status(400).json({ error: 'User already exists. Please login.' });
    }

    try {
      const passwordHash = await bcrypt.hash(password, 10);
      const anonymousId = generateAnonymousId(email);
      const studentCode = email === 'admin@vitstudent.ac.in' ? 'ADMIN001' : generateStudentCode();
      const role = email === 'admin@vitstudent.ac.in' ? 'admin' : 'student';

      db.run(
        'INSERT INTO users (email, password_hash, anonymous_id, student_code, role) VALUES (?, ?, ?, ?, ?)',
        [email, passwordHash, anonymousId, studentCode, role],
        function(err) {
          if (err) {
            console.error('DB error creating user:', err);
            return res.status(500).json({ error: 'Failed to create account' });
          }

          console.log('✓ New user registered:', email, 'Role:', role);
          res.json({
            message: 'Account created successfully',
            anonymousId,
            studentCode,
            role
          });
        }
      );
    } catch (error) {
      console.error('Error hashing password:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });
});

// Login existing user
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) {
      console.error('DB error during login:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    try {
      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      
      if (!passwordMatch) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      console.log('✓ User logged in:', email, 'Role:', user.role);
      res.json({
        message: 'Login successful',
        anonymousId: user.anonymous_id,
        studentCode: user.student_code,
        role: user.role
      });
    } catch (error) {
      console.error('Error verifying password:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });
});

// ==================== COMPLAINT ENDPOINTS ====================

// Submit complaint with optional public visibility
app.post('/complaint', (req, res) => {
  console.log('POST /complaint received');
  console.log('Request body:', req.body);
  
  //const { anonymousId, studentCode, category, description, isPublic } = req.body;
  const { anonymousId, studentCode, category, description, isPublic } = req.body;
  console.log("Regression Test: Complaint route hit successfully.");


  if (!anonymousId || !category || !description) {
    console.log('Missing required fields');
    return res.status(400).json({ error: 'All fields are required' });
  }

  const publicFlag = isPublic ? 1 : 0;

  db.run(
    'INSERT INTO complaints (anonymous_id, student_code, category, description, status, is_public, vote_count) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [anonymousId, studentCode, category, description, 'Received', publicFlag, 0],
    function(err) {
      if (err) {
        console.error('DB error inserting complaint:', err);
        return res.status(500).json({ error: 'Failed to save complaint' });
      }
      console.log('✓ Complaint submitted by anonymous ID:', anonymousId, 'Public:', publicFlag === 1 ? 'Yes' : 'No');
      res.status(200).json({ 
        complaintId: this.lastID,
        message: 'Complaint submitted successfully'
      });
    }
  );
});

// Get complaints for specific anonymous ID (student's own complaints)
app.get('/my-complaints/:anonymousId', (req, res) => {
  const anonymousId = req.params.anonymousId;

  db.all(
    'SELECT id, category, description, status, comments, is_public, vote_count, created_at FROM complaints WHERE anonymous_id = ? ORDER BY created_at DESC',
    [anonymousId],
    (err, rows) => {
      if (err) {
        console.error('DB error fetching complaints:', err);
        return res.status(500).json({ error: 'Failed to fetch complaints' });
      }
      console.log(`✓ Fetched ${rows.length} complaints for anonymous ID: ${anonymousId}`);
      res.json(rows);
    }
  );
});

// Get all PUBLIC complaints for voting (visible to all students)
app.get('/public-complaints', (req, res) => {
  db.all(
    `SELECT id, student_code, category, description, vote_count, created_at 
     FROM complaints 
     WHERE is_public = 1 
     ORDER BY vote_count DESC, created_at DESC`,
    [],
    (err, rows) => {
      if (err) {
        console.error('DB error fetching public complaints:', err);
        return res.status(500).json({ error: 'Failed to fetch public complaints' });
      }
      console.log(`✓ Fetched ${rows.length} public complaints`);
      res.json(rows);
    }
  );
});

// ==================== VOTING ENDPOINTS ====================

// Check if user has voted for a complaint
app.get('/check-vote/:complaintId/:anonymousId', (req, res) => {
  const { complaintId, anonymousId } = req.params;

  db.get(
    'SELECT * FROM votes WHERE complaint_id = ? AND voter_anonymous_id = ?',
    [complaintId, anonymousId],
    (err, row) => {
      if (err) {
        console.error('DB error checking vote:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ hasVoted: !!row });
    }
  );
});

// Vote for a public complaint
app.post('/vote', (req, res) => {
  const { complaintId, voterAnonymousId } = req.body;

  if (!complaintId || !voterAnonymousId) {
    return res.status(400).json({ error: 'Complaint ID and voter ID required' });
  }

  // Check if complaint is public
  db.get('SELECT is_public FROM complaints WHERE id = ?', [complaintId], (err, complaint) => {
    if (err) {
      console.error('DB error checking complaint:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    if (complaint.is_public !== 1) {
      return res.status(403).json({ error: 'This complaint is not public' });
    }

    // Check if already voted
    db.get(
      'SELECT * FROM votes WHERE complaint_id = ? AND voter_anonymous_id = ?',
      [complaintId, voterAnonymousId],
      (err, existingVote) => {
        if (err) {
          console.error('DB error checking existing vote:', err);
          return res.status(500).json({ error: 'Database error' });
        }

        if (existingVote) {
          return res.status(400).json({ error: 'You have already voted for this complaint' });
        }

        // Add vote
        db.run(
          'INSERT INTO votes (complaint_id, voter_anonymous_id) VALUES (?, ?)',
          [complaintId, voterAnonymousId],
          function(err) {
            if (err) {
              console.error('DB error adding vote:', err);
              return res.status(500).json({ error: 'Failed to add vote' });
            }

            // Increment vote count
            db.run(
              'UPDATE complaints SET vote_count = vote_count + 1 WHERE id = ?',
              [complaintId],
              (err) => {
                if (err) {
                  console.error('DB error updating vote count:', err);
                  return res.status(500).json({ error: 'Failed to update vote count' });
                }

                console.log('✓ Vote added for complaint:', complaintId, 'by:', voterAnonymousId);
                res.json({ message: 'Vote added successfully' });
              }
            );
          }
        );
      }
    );
  });
});

// Remove vote (unvote)
app.post('/unvote', (req, res) => {
  const { complaintId, voterAnonymousId } = req.body;

  if (!complaintId || !voterAnonymousId) {
    return res.status(400).json({ error: 'Complaint ID and voter ID required' });
  }

  db.run(
    'DELETE FROM votes WHERE complaint_id = ? AND voter_anonymous_id = ?',
    [complaintId, voterAnonymousId],
    function(err) {
      if (err) {
        console.error('DB error removing vote:', err);
        return res.status(500).json({ error: 'Failed to remove vote' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Vote not found' });
      }

      // Decrement vote count
      db.run(
        'UPDATE complaints SET vote_count = vote_count - 1 WHERE id = ?',
        [complaintId],
        (err) => {
          if (err) {
            console.error('DB error updating vote count:', err);
            return res.status(500).json({ error: 'Failed to update vote count' });
          }

          console.log('✓ Vote removed for complaint:', complaintId, 'by:', voterAnonymousId);
          res.json({ message: 'Vote removed successfully' });
        }
      );
    }
  );
});

// ==================== ADMIN ENDPOINTS ====================

// Get all complaints (admin) - sorted by vote count
app.get('/admin/complaints', (req, res) => {
  db.all(
    `SELECT id, anonymous_id, student_code, category, description, status, comments, 
            is_public, vote_count, created_at, updated_at 
     FROM complaints 
     ORDER BY vote_count DESC, created_at DESC`,
    [],
    (err, rows) => {
      if (err) {
        console.error('DB error fetching all complaints:', err);
        return res.status(500).json({ error: 'Failed to fetch complaints' });
      }
      console.log(`✓ Admin fetched ${rows.length} complaints (sorted by votes)`);
      res.json(rows);
    }
  );
});

// Update complaint status and comments (admin only)
app.post('/admin/update-complaint', (req, res) => {
  const { id, status, comments } = req.body;

  if (!id || !status) {
    return res.status(400).json({ error: 'Complaint ID and status are required' });
  }

  db.run(
    'UPDATE complaints SET status = ?, comments = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, comments || '', id],
    function(err) {
      if (err) {
        console.error('DB error updating complaint:', err);
        return res.status(500).json({ error: 'Failed to update complaint' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Complaint not found' });
      }

      console.log('✓ Complaint updated:', id, 'New status:', status);
      res.json({ message: 'Complaint updated successfully' });
    }
  );
});

// Get comprehensive analytics (admin only)
app.get('/admin/analytics', (req, res) => {
  const analytics = {
    summary: {},
    categoryStats: [],
    statusStats: [],
    resolutionStats: {},
    trendData: []
  };

  // Get overall summary
  db.get(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status = 'Received' THEN 1 ELSE 0 END) as received,
      SUM(CASE WHEN status = 'In Review' THEN 1 ELSE 0 END) as inReview,
      SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) as resolved,
      SUM(CASE WHEN is_public = 1 THEN 1 ELSE 0 END) as publicCount,
      SUM(vote_count) as totalVotes
    FROM complaints
  `, [], (err, summary) => {
    if (err) {
      console.error('DB error fetching summary:', err);
      return res.status(500).json({ error: 'Failed to fetch analytics' });
    }

    analytics.summary = summary;

    // Get category breakdown
    db.all(`
      SELECT 
        category,
        COUNT(*) as count,
        SUM(CASE WHEN status = 'Received' THEN 1 ELSE 0 END) as received,
        SUM(CASE WHEN status = 'In Review' THEN 1 ELSE 0 END) as inReview,
        SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) as resolved,
        SUM(CASE WHEN is_public = 1 THEN 1 ELSE 0 END) as publicCount,
        AVG(CASE 
          WHEN status = 'Resolved' 
          THEN (julianday(updated_at) - julianday(created_at)) 
          ELSE NULL 
        END) as avgResolutionDays
      FROM complaints
      GROUP BY category
      ORDER BY count DESC
    `, [], (err, categoryStats) => {
      if (err) {
        console.error('DB error fetching category stats:', err);
        return res.status(500).json({ error: 'Failed to fetch analytics' });
      }

      analytics.categoryStats = categoryStats;

      // Get status breakdown
      db.all(`
        SELECT 
          status,
          COUNT(*) as count
        FROM complaints
        GROUP BY status
      `, [], (err, statusStats) => {
        if (err) {
          console.error('DB error fetching status stats:', err);
          return res.status(500).json({ error: 'Failed to fetch analytics' });
        }

        analytics.statusStats = statusStats;

        // Get resolution time statistics
        db.get(`
          SELECT 
            AVG(julianday(updated_at) - julianday(created_at)) as avgDays,
            MIN(julianday(updated_at) - julianday(created_at)) as minDays,
            MAX(julianday(updated_at) - julianday(created_at)) as maxDays
          FROM complaints
          WHERE status = 'Resolved'
        `, [], (err, resolutionStats) => {
          if (err) {
            console.error('DB error fetching resolution stats:', err);
            return res.status(500).json({ error: 'Failed to fetch analytics' });
          }

          analytics.resolutionStats = resolutionStats || { avgDays: 0, minDays: 0, maxDays: 0 };

          // Get trend data (complaints per day for last 30 days)
          db.all(`
            SELECT 
              DATE(created_at) as date,
              COUNT(*) as count
            FROM complaints
            WHERE created_at >= DATE('now', '-30 days')
            GROUP BY DATE(created_at)
            ORDER BY date ASC
          `, [], (err, trendData) => {
            if (err) {
              console.error('DB error fetching trend data:', err);
              return res.status(500).json({ error: 'Failed to fetch analytics' });
            }

            analytics.trendData = trendData;

            console.log('✓ Admin fetched comprehensive analytics');
            res.json(analytics);
          });
        });
      });
    });
  });
});

// ==================== SERVER START ====================

app.listen(5000, () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 Whispr Enhanced Backend Server Running');
  console.log('='.repeat(60));
  console.log('📍 URL: http://localhost:5000');
  console.log('👤 Admin: admin@vit.ac.in / 05Rx234ABdA');
  console.log('\n📋 Available Endpoints:');
  console.log('   Authentication:');
  console.log('   - POST /register');
  console.log('   - POST /login');
  console.log('   - POST /check-user');
  console.log('\n   Complaints:');
  console.log('   - POST /complaint (with isPublic option)');
  console.log('   - GET  /my-complaints/:anonymousId');
  console.log('   - GET  /public-complaints');
  console.log('\n   Voting:');
  console.log('   - GET  /check-vote/:complaintId/:anonymousId');
  console.log('   - POST /vote');
  console.log('   - POST /unvote');
  console.log('\n   Admin:');
  console.log('   - GET  /admin/complaints (sorted by votes)');
  console.log('   - POST /admin/update-complaint');
  console.log('   - GET  /admin/analytics (NEW - comprehensive stats)');
  console.log('='.repeat(60) + '\n');
});