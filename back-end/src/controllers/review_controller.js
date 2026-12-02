const review_service = require('../services/review_services')

const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

exports.pending = async (req, res, next) => {
	try {
	  const userId = req.user.id_;

	  const reviews = await review_service.listPending(userId)
	  res.json(reviews);

	} catch (err) {
	  next(err);
	}
};