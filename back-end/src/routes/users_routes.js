const router = require('express').Router()
const users = require('../controllers/user_controller')
const validate = require('../middlewares/validate')
const auth = require('../middlewares/auth')

const {createUserSchema, accountStatusSchema, accountSearch, accountLog} = require('../validators/user_validator')

router.get('/', users.list)

router.get('/me', auth, users.me)

router.get('/subordinates', auth, users.subordinates)

router.post('/login', validate(accountLog), users.log)

router.post('/', validate(createUserSchema), users.create)

router.post('/find/', validate(accountSearch), users.find)

router.post('/validate', validate(accountStatusSchema), users.update)


/*====================================================================
							user notifications
=====================================================================*/

router.post('/notifications/', auth, users.listNotifications)

router.post('/notifications/count', auth, users.unreadCount)

router.post('notification/mark', auth, users.markAsRead)

router.post('notifications/markAll', auth, users.markAllAsRead)

module.exports = router;