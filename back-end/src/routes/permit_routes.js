const router = require('express').Router()
const permit = require('../controllers/permit_controller')
const validate = require('../middlewares/validate')
const auth = require('../middlewares/auth')

router.get('/pending', auth, permit.list)

//router.get('/type', permit.types)

module.exports = router