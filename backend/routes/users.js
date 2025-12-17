const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/auth');

// ========== ADMIN: GET ALL USERS ==========
router.get('/', auth, async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'forbidden' });

  const users = await User.find().select('-password').lean();
  res.json({ users });
});

// ========== ADMIN: GET ONE USER (for "View") ==========
router.get('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'forbidden' });

  const user = await User.findById(req.params.id).select('-password').lean();
  if (!user) return res.json({ error: 'User not found' });

  res.json({ user });
});

// ========== ADMIN: DEACTIVATE USER ==========
router.post('/deactivate/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'forbidden' });

  await User.findByIdAndUpdate(req.params.id, { active: false });
  res.json({ ok: true });
});

// ========== ADMIN: ACTIVATE USER ==========
router.post('/activate/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'forbidden' });

  await User.findByIdAndUpdate(req.params.id, { active: true });
  res.json({ ok: true });
});

// ========== ADMIN: DELETE USER ==========
router.delete('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'forbidden' });

  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
