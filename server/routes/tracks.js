
const express = require('express');

const router = express.Router();

const {
  getAllTracks,
  getTrackById,
  createTrack,
  updateTrack,
  deleteTrack
} = require('../controllers/tracksController');

router.get('/', getAllTracks);
router.post('/', createTrack);

router.patch('/:id', updateTrack);
router.get('/:id', getTrackById);
router.delete('/:id', deleteTrack);

module.exports = router;
