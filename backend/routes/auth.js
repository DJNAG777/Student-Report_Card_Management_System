const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

router.post('/signup', async (req,res)=>{
  try{
    const { name, email, password, role } = req.body;
    if(!email || !password) return res.status(400).json({ error: 'email+password required' });
    const existing = await User.findOne({ email });
    if(existing) return res.status(400).json({ error: 'email exists' });
    const hash = await bcrypt.hash(password, 10);
    const u = await User.create({ name, email, password: hash, role: role || 'student' });
    const token = jwt.sign({ id: u._id, role: u.role }, JWT_SECRET, { expiresIn:'30d' });
    res.json({ token, user: { id: u._id, email: u.email, role: u.role, name:u.name } });
  }catch(e){ console.error(e); res.status(500).json({ error: 'server' })}
});

router.post('/login', async (req,res)=>{
  try{
    const { email, password } = req.body;
    const u = await User.findOne({ email });
    if(!u) return res.status(400).json({ error: 'invalid' });
    const ok = await bcrypt.compare(password, u.password);
    if(!ok) return res.status(400).json({ error: 'invalid' });
    if(!u.active) return res.status(403).json({ error: 'account deactivated' });
    const token = jwt.sign({ id: u._id, role: u.role }, JWT_SECRET, { expiresIn:'30d' });
    res.json({ token, user: { id: u._id, email: u.email, role: u.role, name:u.name } });
  }catch(e){ console.error(e); res.status(500).json({ error: 'server' })}
});

module.exports = router;
