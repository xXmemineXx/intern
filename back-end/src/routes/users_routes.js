const router = require('express').Router()
const users = require('../controllers/user_controller')
const validate = require('../middlewares/validate')
const auth = require('../middlewares/auth')

const {createUserSchema, accountStatusSchema, accountSearch, accountLog} = require('../validators/user_validator')

router.get('/', users.list)

router.get('/me', auth, users.me)

router.get('/subordinates', auth, users.subordinates)

router.get('/services', users.listServices)

router.post('/listValidation', auth, users.listPendingAccount)

router.post('/services/nameOnly', users.potentialSuperior)

router.post('/services/', auth, users.sameService)

router.post('/login', validate(accountLog), users.log)

router.post('/', validate(createUserSchema), users.create)

router.post('/find/', validate(accountSearch), users.find)

router.post('/validate', auth, validate(accountStatusSchema), users.validate)

router.post('/update/password', validate(accountLog), users.changePSWD)

router.post('/me/profile', auth, users.myInfos)

/*===================================================================
					mail services
====================================================================*/

router.post('/forgotPSWD', users.forgotPSWD)

router.post('/verifyCode', users.verifyMail)


/*====================================================================
							user notifications
=====================================================================*/

router.get('/notifications/', auth, users.listNotifications)

router.get('/notifications/count', auth, users.unreadCount)

router.post('/notifications/mark', auth, users.markAsRead)

router.get('/notifications/markAll', auth, users.markAllAsRead)

module.exports = router;