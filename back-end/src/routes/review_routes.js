const router = require('express').Router()
const reviews = require('../controllers/review_controller')
const validate = require('../middlewares/validate')
const auth = require('../middlewares/auth')

router.get('/pending', auth, reviews.pending)

module.exports = router