import React, { useState, useRef, useEffect } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const API_URL = 'http://localhost:5000';

const STATUS_COLORS = {
  'Received': '#FFB74D',
  'In Review': '#64B5F6',
  'Resolved': '#81C784'
};

const CATEGORY_COLORS = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a'];

function StatusMeter({ status }) {
  const color = STATUS_COLORS[status] || '#ededed';
  return (
    <div style={{
      padding: '8px 16px',
      borderRadius: 20,
      margin: "8px 0",
      background: color,
      display: 'inline-block',
      fontWeight: 600,
      fontSize: 13,
      color: '#fff',
      boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
    }}>
      {status}
    </div>
  );
}

function App() {
  const [screen, setScreen] = useState('welcome');
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [anonymousId, setAnonymousId] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [role, setRole] = useState('');
  
  const [category, setCategory] = useState('Academic');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [myComplaints, setMyComplaints] = useState([]);
  const [publicComplaints, setPublicComplaints] = useState([]);
  const [allComplaints, setAllComplaints] = useState([]);
  const [userVotes, setUserVotes] = useState({});
  const [analytics, setAnalytics] = useState(null);
  
  const [commentInputs, setCommentInputs] = useState({});
  const [statusInputs, setStatusInputs] = useState({});
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('submit');
  const [adminTab, setAdminTab] = useState('complaints');

  const emailRef = useRef(null);

  useEffect(() => {
    if (emailRef.current) emailRef.current.focus();
  }, [screen]);

  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError('');
        setSuccess('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setAnonymousId('');
    setStudentCode('');
    setRole('');
    setError('');
    setSuccess('');
    setDescription('');
    setCategory('Academic');
    setIsPublic(false);
  };

  const handleUserTypeSelection = (isExisting) => {
    setError('');
    setSuccess('');
    if (isExisting) {
      setScreen('login');
    } else {
      setScreen('register');
    }
  };

  const handleRegister = async () => {
    setError('');
    setLoading(true);

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }

      setAnonymousId(data.anonymousId);
      setStudentCode(data.studentCode);
      setRole(data.role);
      setSuccess('Account created successfully! Logging you in...');

      setTimeout(() => {
        if (data.role === 'admin') {
          setScreen('admin');
          fetchAllComplaints();
          fetchAnalytics();
        } else {
          setScreen('student');
          fetchMyComplaints(data.anonymousId);
          fetchPublicComplaints(data.anonymousId);
        }
      }, 1500);
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      setAnonymousId(data.anonymousId);
      setStudentCode(data.studentCode);
      setRole(data.role);
      setSuccess('Login successful!');

      setTimeout(() => {
        if (data.role === 'admin') {
          setScreen('admin');
          fetchAllComplaints();
          fetchAnalytics();
        } else {
          setScreen('student');
          fetchMyComplaints(data.anonymousId);
          fetchPublicComplaints(data.anonymousId);
        }
      }, 1000);
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyComplaints = async (anonId) => {
    try {
      const res = await fetch(`${API_URL}/my-complaints/${anonId}`);
      const data = await res.json();
      setMyComplaints(Array.isArray(data) ? data : []);
    } catch (err) {
      setMyComplaints([]);
    }
  };

  const fetchPublicComplaints = async (anonId) => {
    try {
      const res = await fetch(`${API_URL}/public-complaints`);
      const data = await res.json();
      setPublicComplaints(Array.isArray(data) ? data : []);

      const votes = {};
      for (const complaint of data) {
        const voteRes = await fetch(`${API_URL}/check-vote/${complaint.id}/${anonId}`);
        const voteData = await voteRes.json();
        votes[complaint.id] = voteData.hasVoted;
      }
      setUserVotes(votes);
    } catch (err) {
      setPublicComplaints([]);
    }
  };

  const fetchAllComplaints = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/complaints`);
      const data = await res.json();
      setAllComplaints(Array.isArray(data) ? data : []);

      let statusMap = {};
      let commentMap = {};
      data.forEach(c => {
        statusMap[c.id] = c.status || 'Received';
        commentMap[c.id] = c.comments || '';
      });
      setStatusInputs(statusMap);
      setCommentInputs(commentMap);
    } catch (err) {
      setAllComplaints([]);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/analytics`);
      const data = await res.json();
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    }
  };

  const downloadReport = () => {
    if (!analytics) return;

    // Create a new window for PDF generation
    const printWindow = window.open('', '_blank');
    const date = new Date();
    
    const reportHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Whispr Analytics Report - ${date.toLocaleDateString()}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
            padding: 30px;
            color: #333;
            line-height: 1.6;
        }
        .container {
            max-width: 1000px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 3px solid #667eea;
        }
        .header h1 {
            font-size: 36px;
            color: #667eea;
            margin-bottom: 8px;
            font-weight: 800;
        }
        .header .subtitle {
            font-size: 16px;
            color: #666;
            margin-bottom: 6px;
        }
        .header .date {
            font-size: 12px;
            color: #999;
        }
        .section {
            margin-bottom: 30px;
            page-break-inside: avoid;
        }
        .section-title {
            font-size: 20px;
            font-weight: 700;
            color: #333;
            margin-bottom: 15px;
            padding-bottom: 8px;
            border-bottom: 2px solid #e0e0e0;
        }
        .cards {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 15px;
            margin-bottom: 20px;
        }
        .card {
            padding: 15px;
            border-radius: 8px;
            border: 2px solid #e0e0e0;
            text-align: center;
        }
        .card-label {
            font-size: 11px;
            color: #666;
            margin-bottom: 6px;
            font-weight: 600;
            text-transform: uppercase;
        }
        .card-value {
            font-size: 28px;
            font-weight: 800;
            color: #667eea;
        }
        .card-subvalue {
            font-size: 12px;
            color: #666;
            margin-top: 4px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 11px;
        }
        th {
            background: #f5f7fa;
            padding: 10px 8px;
            text-align: left;
            font-weight: 700;
            color: #333;
            border: 1px solid #ddd;
        }
        td {
            padding: 8px;
            border: 1px solid #e8e8e8;
        }
        tr:nth-child(even) {
            background: #f9f9f9;
        }
        .badge {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 700;
        }
        .badge-received { background: #FFE0B2; color: #E65100; }
        .badge-review { background: #BBDEFB; color: #1565C0; }
        .badge-resolved { background: #C8E6C9; color: #2E7D32; }
        .badge-public { background: #E1BEE7; color: #6A1B9A; }
        .badge-private { background: #FFF9C4; color: #F57F17; }
        .footer {
            margin-top: 40px;
            padding-top: 15px;
            border-top: 2px solid #e0e0e0;
            text-align: center;
            color: #999;
            font-size: 11px;
        }
        .insight-box {
            background: #f8f9fa;
            padding: 15px;
            border-radius: 8px;
            border-left: 4px solid #667eea;
            margin-top: 15px;
        }
        .insight-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid #e0e0e0;
        }
        .insight-row:last-child {
            border-bottom: none;
        }
        .insight-label {
            font-weight: 600;
            color: #555;
        }
        .insight-value {
            color: #667eea;
            font-weight: 700;
        }
        @media print {
            body { padding: 20px; }
            .section { page-break-inside: avoid; }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔒 Whispr Analytics Report</h1>
            <div class="subtitle">Secure & Anonymous Grievance System</div>
            <div class="date">Generated on ${date.toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}</div>
        </div>

        <div class="section">
            <h2 class="section-title">📊 Executive Summary</h2>
            <div class="cards">
                <div class="card">
                    <div class="card-label">Total Complaints</div>
                    <div class="card-value">${analytics.summary.total}</div>
                </div>
                <div class="card">
                    <div class="card-label">Pending</div>
                    <div class="card-value">${analytics.summary.received}</div>
                </div>
                <div class="card">
                    <div class="card-label">In Review</div>
                    <div class="card-value">${analytics.summary.inReview}</div>
                </div>
                <div class="card">
                    <div class="card-label">Resolved</div>
                    <div class="card-value">${analytics.summary.resolved}</div>
                </div>
                <div class="card">
                    <div class="card-label">Public Complaints</div>
                    <div class="card-value">${analytics.summary.publicCount}</div>
                </div>
                <div class="card">
                    <div class="card-label">Avg. Resolution Time</div>
                    <div class="card-value">${analytics.resolutionStats.avgDays ? analytics.resolutionStats.avgDays.toFixed(1) : '0'}</div>
                    <div class="card-subvalue">days</div>
                </div>
            </div>

            <div class="insight-box">
                <div class="insight-row">
                    <span class="insight-label">Resolution Rate:</span>
                    <span class="insight-value">${analytics.summary.total > 0 ? ((analytics.summary.resolved / analytics.summary.total) * 100).toFixed(1) : 0}%</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Most Common Category:</span>
                    <span class="insight-value">${analytics.categoryStats.length > 0 ? analytics.categoryStats[0].category : 'N/A'}</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Public vs Private Ratio:</span>
                    <span class="insight-value">${analytics.summary.publicCount} : ${analytics.summary.total - analytics.summary.publicCount}</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Total Votes Cast:</span>
                    <span class="insight-value">${analytics.summary.totalVotes || 0}</span>
                </div>
            </div>
        </div>

        <div class="section">
            <h2 class="section-title">📂 Category-wise Analysis</h2>
            <table>
                <thead>
                    <tr>
                        <th>Category</th>
                        <th style="text-align: center;">Total</th>
                        <th style="text-align: center;">Pending</th>
                        <th style="text-align: center;">In Review</th>
                        <th style="text-align: center;">Resolved</th>
                        <th style="text-align: center;">Public</th>
                        <th style="text-align: center;">Avg. Resolution</th>
                    </tr>
                </thead>
                <tbody>
                    ${analytics.categoryStats.map(cat => `
                    <tr>
                        <td><strong>${cat.category}</strong></td>
                        <td style="text-align: center; font-weight: 700;">${cat.count}</td>
                        <td style="text-align: center;">${cat.received}</td>
                        <td style="text-align: center;">${cat.inReview}</td>
                        <td style="text-align: center;">${cat.resolved}</td>
                        <td style="text-align: center;">${cat.publicCount}</td>
                        <td style="text-align: center;">${cat.avgResolutionDays ? cat.avgResolutionDays.toFixed(1) + ' days' : 'N/A'}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div class="section">
            <h2 class="section-title">📋 Detailed Complaints List (Last 50)</h2>
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Category</th>
                        <th>Status</th>
                        <th>Visibility</th>
                        <th style="text-align: center;">Votes</th>
                        <th>Created Date</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    ${allComplaints.slice(0, 50).map(c => `
                    <tr>
                        <td><strong>#${c.id}</strong></td>
                        <td>${c.category}</td>
                        <td>
                            <span class="badge ${
                              c.status === 'Received' ? 'badge-received' : 
                              c.status === 'In Review' ? 'badge-review' : 
                              'badge-resolved'
                            }">${c.status}</span>
                        </td>
                        <td>
                            <span class="badge ${c.is_public === 1 ? 'badge-public' : 'badge-private'}">
                                ${c.is_public === 1 ? 'Public' : 'Private'}
                            </span>
                        </td>
                        <td style="text-align: center; font-weight: 700;">${c.vote_count}</td>
                        <td>${new Date(c.created_at).toLocaleDateString()}</td>
                        <td style="font-size: 10px;">${c.description.substring(0, 80)}${c.description.length > 80 ? '...' : ''}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
            ${allComplaints.length > 50 ? `<p style="text-align: center; margin-top: 10px; color: #666; font-size: 11px;">Showing 50 of ${allComplaints.length} total complaints</p>` : ''}
        </div>

        <div class="section">
            <h2 class="section-title">📈 Performance Metrics</h2>
            <div class="insight-box">
                <div class="insight-row">
                    <span class="insight-label">Average Resolution Time:</span>
                    <span class="insight-value">${analytics.resolutionStats.avgDays ? analytics.resolutionStats.avgDays.toFixed(2) : '0'} days</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Fastest Resolution:</span>
                    <span class="insight-value">${analytics.resolutionStats.minDays ? analytics.resolutionStats.minDays.toFixed(2) : '0'} days</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Longest Resolution:</span>
                    <span class="insight-value">${analytics.resolutionStats.maxDays ? analytics.resolutionStats.maxDays.toFixed(2) : '0'} days</span>
                </div>
                <div class="insight-row">
                    <span class="insight-label">Complaints Resolved Today:</span>
                    <span class="insight-value">${allComplaints.filter(c => 
                      c.status === 'Resolved' && 
                      new Date(c.updated_at).toDateString() === new Date().toDateString()
                    ).length}</span>
                </div>
            </div>
        </div>

        <div class="footer">
            <p><strong>Whispr - Secure & Anonymous Grievance System</strong></p>
            <p>This report is confidential and intended for authorized personnel only.</p>
            <p>Report ID: ${date.getTime()} | Generated by Admin Dashboard</p>
        </div>
    </div>

    <script>
        window.onload = function() {
            setTimeout(function() {
                window.print();
            }, 500);
        };
        
        window.onafterprint = function() {
            window.close();
        };
    </script>
</body>
</html>
    `;

    printWindow.document.write(reportHTML);
    printWindow.document.close();
    
    setSuccess('Print dialog opened! Save as PDF or print directly.');
  };

  const submitComplaint = async () => {
    setError('');
    setSuccess('');
    
    if (!description.trim()) {
      setError('Please describe your complaint');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonymousId,
          studentCode,
          category,
          description,
          isPublic
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to submit complaint');
        setLoading(false);
        return;
      }

      setSuccess(isPublic ? 'Complaint submitted and made public!' : 'Complaint submitted successfully!');
      setDescription('');
      setIsPublic(false);
      await fetchMyComplaints(anonymousId);
      if (isPublic) {
        await fetchPublicComplaints(anonymousId);
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (complaintId) => {
    try {
      const hasVoted = userVotes[complaintId];
      const endpoint = hasVoted ? '/unvote' : '/vote';
      
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complaintId,
          voterAnonymousId: anonymousId
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to vote');
        return;
      }

      setSuccess(hasVoted ? 'Vote removed' : 'Vote added!');
      await fetchPublicComplaints(anonymousId);
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const updateComplaint = async (id) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/update-complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: statusInputs[id],
          comments: commentInputs[id]
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to update complaint');
        setLoading(false);
        return;
      }

      setSuccess('Complaint updated successfully!');
      fetchAllComplaints();
      fetchAnalytics();
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    resetForm();
    setScreen('welcome');
  };

  // WELCOME SCREEN
  if (screen === 'welcome') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}>
        <div style={{
          maxWidth: 480,
          width: '100%',
          padding: '48px 40px',
          borderRadius: 20,
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          background: 'rgba(255,255,255,0.98)',
          backdropFilter: 'blur(10px)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div style={{
              fontSize: 64,
              marginBottom: 16,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              fontWeight: 800
            }}>🔒</div>
            <h1 style={{ 
              margin: 0,
              fontSize: 42,
              fontWeight: 800,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Whispr</h1>
            <p style={{ 
              margin: '12px 0 0 0',
              color: '#666',
              fontSize: 16,
              fontWeight: 500
            }}>
              Secure & Anonymous Grievance System
            </p>
          </div>

          <h2 style={{ 
            fontSize: 24,
            fontWeight: 700,
            color: '#333',
            marginBottom: 12,
            textAlign: 'center'
          }}>Welcome!</h2>
          <p style={{ 
            marginBottom: 32,
            color: '#666',
            textAlign: 'center',
            fontSize: 15
          }}>
            Choose your account type to continue
          </p>

          <button
            onClick={() => handleUserTypeSelection(false)}
            style={{
              width: '100%',
              padding: 18,
              marginBottom: 16,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: 12,
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
              transition: 'transform 0.2s, box-shadow 0.2s'
            }}
            onMouseOver={e => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.5)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
            }}
          >
            🆕 New User - Create Account
          </button>

          <button
            onClick={() => handleUserTypeSelection(true)}
            style={{
              width: '100%',
              padding: 18,
              background: 'white',
              color: '#667eea',
              border: '2px solid #667eea',
              borderRadius: 12,
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseOver={e => {
              e.currentTarget.style.background = '#f8f9ff';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = 'white';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            👤 Existing User - Login
          </button>
        </div>
      </div>
    );
  }

  // REGISTER SCREEN
  if (screen === 'register') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}>
        <div style={{
          maxWidth: 450,
          width: '100%',
          padding: '40px 36px',
          borderRadius: 20,
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          background: 'white'
        }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: '#333', marginBottom: 8 }}>Create Account</h2>
          <p style={{ color: '#666', marginBottom: 32, fontSize: 15 }}>
            Register with your institutional email
          </p>

          <input
            ref={emailRef}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="your.email@vitstudent.ac.in"
            disabled={loading}
            style={{
              width: '100%',
              fontSize: 15,
              padding: 16,
              marginBottom: 16,
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              transition: 'border 0.3s',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = '#667eea'}
            onBlur={e => e.target.style.borderColor = '#e0e0e0'}
          />

          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Create a password (min 6 characters)"
            disabled={loading}
            onKeyPress={e => e.key === 'Enter' && handleRegister()}
            style={{
              width: '100%',
              fontSize: 15,
              padding: 16,
              marginBottom: 16,
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              transition: 'border 0.3s',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = '#667eea'}
            onBlur={e => e.target.style.borderColor = '#e0e0e0'}
          />

          {error && (
            <div style={{
              color: '#d32f2f',
              marginBottom: 16,
              padding: 14,
              background: '#ffebee',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 500
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              color: '#388e3c',
              marginBottom: 16,
              padding: 14,
              background: '#e8f5e9',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 500
            }}>{success}</div>
          )}

          <button
            onClick={handleRegister}
            disabled={loading}
            style={{
              width: '100%',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              border: 0,
              color: 'white',
              padding: 16,
              fontWeight: 700,
              fontSize: 16,
              borderRadius: 12,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1,
              boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
              transition: 'transform 0.2s'
            }}
            onMouseOver={e => !loading && (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>

          <button
            onClick={() => setScreen('welcome')}
            disabled={loading}
            style={{
              width: '100%',
              marginTop: 12,
              background: 'transparent',
              border: 0,
              color: '#666',
              padding: 14,
              borderRadius: 12,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 15
            }}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    );
  }

  // LOGIN SCREEN
  if (screen === 'login') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}>
        <div style={{
          maxWidth: 450,
          width: '100%',
          padding: '40px 36px',
          borderRadius: 20,
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          background: 'white'
        }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: '#333', marginBottom: 8 }}>Welcome Back</h2>
          <p style={{ color: '#666', marginBottom: 32, fontSize: 15 }}>
            Login to access your account
          </p>

          <input
            ref={emailRef}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="your.email@vitstudent.ac.in"
            disabled={loading}
            style={{
              width: '100%',
              fontSize: 15,
              padding: 16,
              marginBottom: 16,
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              transition: 'border 0.3s',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = '#667eea'}
            onBlur={e => e.target.style.borderColor = '#e0e0e0'}
          />

          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter your password"
            disabled={loading}
            onKeyPress={e => e.key === 'Enter' && handleLogin()}
            style={{
              width: '100%',
              fontSize: 15,
              padding: 16,
              marginBottom: 16,
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              transition: 'border 0.3s',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = '#667eea'}
            onBlur={e => e.target.style.borderColor = '#e0e0e0'}
          />

          {error && (
            <div style={{
              color: '#d32f2f',
              marginBottom: 16,
              padding: 14,
              background: '#ffebee',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 500
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              color: '#388e3c',
              marginBottom: 16,
              padding: 14,
              background: '#e8f5e9',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 500
            }}>{success}</div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            style={{
              width: '100%',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              border: 0,
              color: 'white',
              padding: 16,
              fontWeight: 700,
              fontSize: 16,
              borderRadius: 12,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1,
              boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
              transition: 'transform 0.2s'
            }}
            onMouseOver={e => !loading && (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>

          <button
            onClick={() => setScreen('welcome')}
            disabled={loading}
            style={{
              width: '100%',
              marginTop: 12,
              background: 'transparent',
              border: 0,
              color: '#666',
              padding: 14,
              borderRadius: 12,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 15
            }}
          >
            ← Back to Home
          </button>
        </div>
      </div>
    );
  }

  // STUDENT DASHBOARD
  if (screen === 'student') {
    return (
      <div style={{ 
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
        padding: '40px 20px'
      }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            padding: 32,
            borderRadius: 20,
            marginBottom: 24,
            boxShadow: '0 10px 40px rgba(102, 126, 234, 0.3)'
          }}>
            <h2 style={{ marginBottom: 16, fontSize: 32, fontWeight: 800 }}>Student Dashboard</h2>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 14, opacity: 0.95 }}>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Anonymous ID</div>
                <div style={{ 
                  letterSpacing: 1.5,
                  fontFamily: 'monospace',
                  fontSize: 16,
                  fontWeight: 700,
                  background: 'rgba(255,255,255,0.2)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  display: 'inline-block'
                }}>{anonymousId}</div>
              </div>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Display Code</div>
                <div style={{ 
                  letterSpacing: 1.5,
                  fontFamily: 'monospace',
                  fontSize: 16,
                  fontWeight: 700,
                  background: 'rgba(255,255,255,0.2)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  display: 'inline-block'
                }}>{studentCode}</div>
              </div>
            </div>
          </div>

          <div style={{
            display: 'flex',
            gap: 12,
            marginBottom: 24,
            background: 'white',
            padding: '8px',
            borderRadius: 16,
            boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
          }}>
            {['submit', 'my-complaints', 'public-wall'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  flex: 1,
                  padding: '14px 20px',
                  background: activeTab === tab ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : 'transparent',
                  color: activeTab === tab ? 'white' : '#666',
                  border: 'none',
                  borderRadius: 12,
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 15,
                  transition: 'all 0.3s',
                  boxShadow: activeTab === tab ? '0 4px 12px rgba(102, 126, 234, 0.3)' : 'none'
                }}
              >
                {tab === 'submit' && '📝 Submit'}
                {tab === 'my-complaints' && `📋 My Complaints (${myComplaints.length})`}
                {tab === 'public-wall' && `🌐 Public Wall (${publicComplaints.length})`}
              </button>
            ))}
          </div>

          {error && (
            <div style={{
              color: '#d32f2f',
              marginBottom: 20,
              padding: 16,
              background: '#ffebee',
              borderRadius: 12,
              fontWeight: 500,
              boxShadow: '0 2px 8px rgba(211, 47, 47, 0.2)'
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              color: '#388e3c',
              marginBottom: 20,
              padding: 16,
              background: '#e8f5e9',
              borderRadius: 12,
              fontWeight: 500,
              boxShadow: '0 2px 8px rgba(56, 142, 60, 0.2)'
            }}>{success}</div>
          )}

          {activeTab === 'submit' && (
            <div style={{
              background: 'white',
              padding: 32,
              borderRadius: 20,
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
            }}>
              <h3 style={{ marginTop: 0, fontSize: 24, fontWeight: 800, color: '#333' }}>Submit New Complaint</h3>
              
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 700, color: '#333', fontSize: 14 }}>Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                style={{
                  width: '100%',
                  padding: 14,
                  fontSize: 15,
                  marginBottom: 20,
                  border: '2px solid #e0e0e0',
                  borderRadius: 12,
                  fontWeight: 500,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option>Academic</option>
                <option>Mental Health</option>
                <option>Infrastructure</option>
                <option>Harassment</option>
                <option>Financial</option>
                <option>Other</option>
              </select>

              <label style={{ display: 'block', marginBottom: 8, fontWeight: 700, color: '#333', fontSize: 14 }}>Description</label>
              <textarea
                rows={5}
                placeholder="Describe your complaint in detail..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                style={{
                  width: '100%',
                  padding: 14,
                  fontSize: 15,
                  marginBottom: 20,
                  border: '2px solid #e0e0e0',
                  borderRadius: 12,
                  fontFamily: 'inherit',
                  resize: 'vertical',
                  outline: 'none'
                }}
              />

              <div style={{
                background: 'linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%)',
                padding: 20,
                borderRadius: 12,
                marginBottom: 20,
                border: '2px solid #e0e0e0'
              }}>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={e => setIsPublic(e.target.checked)}
                    style={{ marginRight: 12, width: 20, height: 20, cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: '#333' }}>🌐 Make this complaint public</div>
                    <div style={{ fontSize: 13, color: '#666', marginTop: 6 }}>
                      Other students can see and vote for this complaint to increase visibility
                    </div>
                  </div>
                </label>
              </div>

              <button
                onClick={submitComplaint}
                disabled={loading}
                style={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: "white",
                  width: "100%",
                  padding: 16,
                  fontWeight: 700,
                  border: 0,
                  borderRadius: 12,
                  fontSize: 16,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                  boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
                  transition: 'transform 0.2s'
                }}
                onMouseOver={e => !loading && (e.currentTarget.style.transform = 'translateY(-2px)')}
                onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                {loading ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </div>
          )}

          {activeTab === 'my-complaints' && (
            <div>
              <h3 style={{ fontSize: 24, fontWeight: 800, color: '#333', marginBottom: 20 }}>Your Submitted Complaints</h3>
              {myComplaints.length === 0 ? (
                <div style={{
                  background: 'white',
                  padding: 60,
                  borderRadius: 20,
                  textAlign: 'center',
                  color: '#999',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                }}>
                  <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>No complaints submitted yet</div>
                </div>
              ) : (
                myComplaints.map(c => (
                  <div
                    key={c.id}
                    style={{
                      border: '2px solid #e8ecf1',
                      borderRadius: 16,
                      padding: 24,
                      marginBottom: 16,
                      background: 'white',
                      boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onMouseOver={e => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.1)';
                    }}
                    onMouseOut={e => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.06)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <b style={{ fontSize: 18, color: '#333' }}>{c.category}</b>
                        {c.is_public === 1 && (
                          <span style={{ 
                            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            color: 'white',
                            padding: '6px 12px',
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 700
                          }}>
                            🌐 Public
                          </span>
                        )}
                      </div>
                      <span style={{ color: '#999', fontSize: 13, fontWeight: 500 }}>
                        {new Date(c.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div style={{ marginBottom: 16, color: '#555', lineHeight: 1.6 }}>{c.description}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                      <StatusMeter status={c.status} />
                      {c.is_public === 1 && (
                        <div style={{ 
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: 'linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%)',
                          padding: '8px 16px',
                          borderRadius: 10
                        }}>
                          <span style={{ fontSize: 20 }}>👍</span>
                          <span style={{ fontWeight: 700, fontSize: 16 }}>{c.vote_count}</span>
                          <span style={{ fontSize: 13, color: '#666', fontWeight: 600 }}>votes</span>
                        </div>
                      )}
                    </div>
                    {c.comments && (
                      <div style={{
                        marginTop: 16,
                        padding: 16,
                        background: 'linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%)',
                        borderLeft: '4px solid #667eea',
                        borderRadius: 8
                      }}>
                        <b style={{ color: '#667eea', fontWeight: 700 }}>Admin Response:</b>
                        <div style={{ marginTop: 8, color: '#555', lineHeight: 1.6 }}>{c.comments}</div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'public-wall' && (
            <div>
              <h3 style={{ fontSize: 24, fontWeight: 800, color: '#333', marginBottom: 12 }}>Public Complaints Wall</h3>
              <p style={{ color: '#666', marginBottom: 24, fontSize: 15 }}>
                Help prioritize issues by voting for complaints that matter to you
              </p>
              {publicComplaints.length === 0 ? (
                <div style={{
                  background: 'white',
                  padding: 60,
                  borderRadius: 20,
                  textAlign: 'center',
                  color: '#999',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                }}>
                  <div style={{ fontSize: 48, marginBottom: 16 }}>🌐</div>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>No public complaints yet</div>
                </div>
              ) : (
                publicComplaints.map(c => (
                  <div
                    key={c.id}
                    style={{
                      border: '2px solid #e8ecf1',
                      borderRadius: 16,
                      padding: 24,
                      marginBottom: 16,
                      background: 'white',
                      boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                      display: 'flex',
                      gap: 20,
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onMouseOver={e => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.1)';
                    }}
                    onMouseOut={e => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.06)';
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <b style={{ fontSize: 18, color: '#333' }}>{c.category}</b>
                        <span style={{ color: '#999', fontSize: 13, fontWeight: 500 }}>
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div style={{ marginBottom: 12, color: '#555', lineHeight: 1.6 }}>{c.description}</div>
                      <div style={{ 
                        fontSize: 12,
                        color: '#999',
                        fontFamily: 'monospace',
                        background: '#f5f7fa',
                        padding: '6px 10px',
                        borderRadius: 6,
                        display: 'inline-block',
                        fontWeight: 600
                      }}>
                        By: {c.student_code}
                      </div>
                    </div>
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: 90
                    }}>
                      <button
                        onClick={() => handleVote(c.id)}
                        style={{
                          background: userVotes[c.id] 
                            ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                            : 'linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%)',
                          color: userVotes[c.id] ? 'white' : '#666',
                          border: 'none',
                          borderRadius: 12,
                          padding: '12px 20px',
                          cursor: 'pointer',
                          fontSize: 24,
                          marginBottom: 10,
                          boxShadow: userVotes[c.id] 
                            ? '0 4px 12px rgba(102, 126, 234, 0.3)'
                            : '0 2px 8px rgba(0,0,0,0.06)',
                          transition: 'all 0.2s'
                        }}
                        onMouseOver={e => e.currentTarget.style.transform = 'scale(1.1)'}
                        onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                      >
                        👍
                      </button>
                      <div style={{ fontWeight: 800, fontSize: 22, color: '#333' }}>{c.vote_count}</div>
                      <div style={{ fontSize: 12, color: '#999', fontWeight: 600 }}>votes</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          <button
            onClick={handleLogout}
            style={{
              marginTop: 32,
              background: 'white',
              color: '#666',
              padding: '12px 24px',
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 15,
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              transition: 'all 0.2s'
            }}
            onMouseOver={e => {
              e.currentTarget.style.background = '#f5f7fa';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = 'white';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            ← Logout
          </button>
        </div>
      </div>
    );
  }

  // ADMIN DASHBOARD
  if (screen === 'admin') {
    return (
      <div style={{ 
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
        padding: '40px 20px'
      }}>
        <div style={{ maxWidth: 1600, margin: "0 auto" }}>
          <div style={{
            background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
            color: 'white',
            padding: 32,
            borderRadius: 20,
            marginBottom: 24,
            boxShadow: '0 10px 40px rgba(240, 147, 251, 0.3)'
          }}>
            <h2 style={{ marginBottom: 8, fontSize: 32, fontWeight: 800 }}>Admin Dashboard</h2>
            <p style={{ margin: 0, opacity: 0.95, fontSize: 16 }}>Comprehensive complaint management and analytics</p>
          </div>

          <div style={{
            display: 'flex',
            gap: 12,
            marginBottom: 24,
            background: 'white',
            padding: '8px',
            borderRadius: 16,
            boxShadow: '0 2px 10px rgba(0,0,0,0.08)'
          }}>
            {['complaints', 'analytics'].map(tab => (
              <button
                key={tab}
                onClick={() => {
                  setAdminTab(tab);
                  if (tab === 'analytics') fetchAnalytics();
                }}
                style={{
                  flex: 1,
                  padding: '14px 20px',
                  background: adminTab === tab ? 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' : 'transparent',
                  color: adminTab === tab ? 'white' : '#666',
                  border: 'none',
                  borderRadius: 12,
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 15,
                  transition: 'all 0.3s',
                  boxShadow: adminTab === tab ? '0 4px 12px rgba(240, 147, 251, 0.3)' : 'none'
                }}
              >
                {tab === 'complaints' && `📋 Manage Complaints (${allComplaints.length})`}
                {tab === 'analytics' && '📊 Analytics & Reports'}
              </button>
            ))}
          </div>

          {error && (
            <div style={{
              color: '#d32f2f',
              marginBottom: 20,
              padding: 16,
              background: '#ffebee',
              borderRadius: 12,
              fontWeight: 500,
              boxShadow: '0 2px 8px rgba(211, 47, 47, 0.2)'
            }}>{error}</div>
          )}
          {success && (
            <div style={{
              color: '#388e3c',
              marginBottom: 20,
              padding: 16,
              background: '#e8f5e9',
              borderRadius: 12,
              fontWeight: 500,
              boxShadow: '0 2px 8px rgba(56, 142, 60, 0.2)'
            }}>{success}</div>
          )}

          {adminTab === 'analytics' && analytics && (
            <div>
              <div style={{ 
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 24
              }}>
                <h3 style={{ fontSize: 24, fontWeight: 800, color: '#333', margin: 0 }}>
                  Complaint Analytics & Insights
                </h3>
                <button
                  onClick={downloadReport}
                  style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    padding: '12px 24px',
                    border: 'none',
                    borderRadius: 12,
                    fontWeight: 700,
                    fontSize: 15,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                    transition: 'transform 0.2s'
                  }}
                  onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                  📥 Download Full Report
                </button>
              </div>

              {/* Summary Cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 16,
                marginBottom: 32
              }}>
                <div style={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(102, 126, 234, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>Total Complaints</div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{analytics.summary.total}</div>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, #FFB74D 0%, #FF9800 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(255, 183, 77, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>Pending</div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{analytics.summary.received}</div>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, #64B5F6 0%, #2196F3 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(100, 181, 246, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>In Review</div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{analytics.summary.inReview}</div>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, #81C784 0%, #4CAF50 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(129, 199, 132, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>Resolved</div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{analytics.summary.resolved}</div>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(240, 147, 251, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>Public Complaints</div>
                  <div style={{ fontSize: 36, fontWeight: 800 }}>{analytics.summary.publicCount}</div>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                  color: 'white',
                  padding: 24,
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(79, 172, 254, 0.3)'
                }}>
                  <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8, fontWeight: 600 }}>Avg. Resolution Time</div>
                  <div style={{ fontSize: 32, fontWeight: 800 }}>{analytics.resolutionStats.avgDays.toFixed(1)} days</div>
                </div>
              </div>

              {/* Charts Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
                gap: 20,
                marginBottom: 32
              }}>
                {/* Category Distribution */}
                <div style={{
                  background: 'white',
                  padding: 28,
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                }}>
                  <h4 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 800, color: '#333' }}>
                    Complaints by Category
                  </h4>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={analytics.categoryStats}
                        dataKey="count"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({category, count}) => `${category}: ${count}`}
                      >
                        {analytics.categoryStats.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Status Distribution */}
                <div style={{
                  background: 'white',
                  padding: 28,
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                }}>
                  <h4 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 800, color: '#333' }}>
                    Status Distribution
                  </h4>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={analytics.statusStats}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="status" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#667eea" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Trend Over Time */}
                <div style={{
                  background: 'white',
                  padding: 28,
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                  gridColumn: 'span 2'
                }}>
                  <h4 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 800, color: '#333' }}>
                    Complaint Trends Over Time
                  </h4>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={analytics.trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="count" stroke="#667eea" strokeWidth={3} name="Complaints" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Detailed Statistics Table */}
              <div style={{
                background: 'white',
                padding: 28,
                borderRadius: 16,
                boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                marginBottom: 32
              }}>
                <h4 style={{ margin: '0 0 20px 0', fontSize: 18, fontWeight: 800, color: '#333' }}>
                  Category-wise Breakdown
                </h4>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse'
                  }}>
                    <thead>
                      <tr style={{ background: '#f5f7fa', borderBottom: '2px solid #e0e0e0' }}>
                        <th style={{ padding: 16, textAlign: 'left', fontWeight: 700, color: '#333' }}>Category</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>Total</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>Received</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>In Review</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>Resolved</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>Public</th>
                        <th style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#333' }}>Avg. Resolution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.categoryStats.map((cat, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f0f0f0' }}>
                          <td style={{ padding: 16, fontWeight: 600, color: '#333' }}>{cat.category}</td>
                          <td style={{ padding: 16, textAlign: 'center', fontWeight: 600 }}>{cat.count}</td>
                          <td style={{ padding: 16, textAlign: 'center' }}>{cat.received}</td>
                          <td style={{ padding: 16, textAlign: 'center' }}>{cat.inReview}</td>
                          <td style={{ padding: 16, textAlign: 'center' }}>{cat.resolved}</td>
                          <td style={{ padding: 16, textAlign: 'center' }}>{cat.publicCount}</td>
                          <td style={{ padding: 16, textAlign: 'center', fontWeight: 600 }}>
                            {cat.avgResolutionDays ? `${cat.avgResolutionDays.toFixed(1)} days` : 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {adminTab === 'complaints' && (
            <div>
              {allComplaints.length === 0 ? (
                <div style={{
                  background: 'white',
                  padding: 60,
                  borderRadius: 20,
                  textAlign: 'center',
                  color: '#999',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                }}>
                  <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>No complaints submitted yet</div>
                </div>
              ) : (
                <div style={{ 
                  background: 'white',
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                  overflow: 'hidden'
                }}>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: "100%",
                      borderCollapse: "collapse"
                    }}>
                      <thead>
                        <tr style={{ background: 'linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%)' }}>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>ID</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Votes</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Visibility</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Anonymous ID</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Category</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Description</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Status</th>
                          <th style={{ padding: 16, textAlign: 'left', borderBottom: '2px solid #e0e0e0', fontWeight: 700, fontSize: 13, color: '#333' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allComplaints.map(c => (
                          <tr key={c.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                            <td style={{ padding: 16, fontWeight: 700, color: '#667eea' }}>#{c.id}</td>
                            <td style={{ padding: 16 }}>
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                background: c.vote_count > 0 ? 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)' : '#f5f5f5',
                                padding: '8px 12px',
                                borderRadius: 8,
                                justifyContent: 'center',
                                minWidth: 60
                              }}>
                                <span style={{ fontSize: 16 }}>👍</span>
                                <span style={{ fontWeight: 700, fontSize: 15 }}>{c.vote_count}</span>
                              </div>
                            </td>
                            <td style={{ padding: 16 }}>
                              {c.is_public === 1 ? (
                                <span style={{
                                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                  color: 'white',
                                  padding: '6px 12px',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  display: 'inline-block'
                                }}>
                                  🌐 Public
                                </span>
                              ) : (
                                <span style={{
                                  background: 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)',
                                  color: '#e65100',
                                  padding: '6px 12px',
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  display: 'inline-block'
                                }}>
                                  🔒 Private
                                </span>
                              )}
                            </td>
                            <td style={{ padding: 16, fontFamily: 'monospace', fontSize: 11, color: '#666' }}>{c.anonymous_id}</td>
                            <td style={{ padding: 16, fontWeight: 600, color: '#333' }}>{c.category}</td>
                            <td style={{ padding: 16, maxWidth: 300, color: '#555', lineHeight: 1.5 }}>{c.description}</td>
                            <td style={{ padding: 16 }}>
                              <StatusMeter status={c.status} />
                              {c.comments && (
                                <div style={{ fontSize: 11, marginTop: 6, color: '#666', fontStyle: 'italic' }}>
                                  {c.comments.substring(0, 50)}{c.comments.length > 50 ? '...' : ''}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: 16, minWidth: 280 }}>
                              <textarea
                                rows={2}
                                placeholder="Add comment for student..."
                                value={commentInputs[c.id] || ''}
                                onChange={(e) => setCommentInputs(prev => ({
                                  ...prev,
                                  [c.id]: e.target.value
                                }))}
                                style={{
                                  width: '100%',
                                  padding: 10,
                                  marginBottom: 8,
                                  border: '2px solid #e0e0e0',
                                  borderRadius: 8,
                                  fontSize: 13,
                                  fontFamily: 'inherit',
                                  resize: 'vertical',
                                  outline: 'none'
                                }}
                              />
                              <select
                                value={statusInputs[c.id] || c.status}
                                onChange={(e) => setStatusInputs(prev => ({
                                  ...prev,
                                  [c.id]: e.target.value
                                }))}
                                style={{
                                  width: '100%',
                                  padding: 10,
                                  marginBottom: 8,
                                  border: '2px solid #e0e0e0',
                                  borderRadius: 8,
                                  fontWeight: 600,
                                  outline: 'none',
                                  cursor: 'pointer'
                                }}
                              >
                                <option>Received</option>
                                <option>In Review</option>
                                <option>Resolved</option>
                              </select>
                              <button
                                onClick={() => updateComplaint(c.id)}
                                disabled={loading}
                                style={{
                                  width: '100%',
                                  padding: 10,
                                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: 8,
                                  cursor: loading ? 'not-allowed' : 'pointer',
                                  opacity: loading ? 0.6 : 1,
                                  fontWeight: 700,
                                  fontSize: 14,
                                  boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)',
                                  transition: 'transform 0.2s'
                                }}
                                onMouseOver={e => !loading && (e.currentTarget.style.transform = 'translateY(-2px)')}
                                onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
                              >
                                Update
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleLogout}
            style={{
              marginTop: 32,
              background: 'white',
              color: '#666',
              padding: '12px 24px',
              border: '2px solid #e0e0e0',
              borderRadius: 12,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 15,
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              transition: 'all 0.2s'
            }}
            onMouseOver={e => {
              e.currentTarget.style.background = '#f5f7fa';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = 'white';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            ← Logout
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export default App;