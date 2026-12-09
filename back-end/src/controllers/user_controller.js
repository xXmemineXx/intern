const user_service = require('../services/users_services')
const prisma = require('../prisma')
const mail_service = require('../services/mail_service')

const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

exports.list = async (req, res, next) => {
	try {
		res.json(await user_service.list())
	} catch (err) {
		next(err)
	}
}

exports.listServices = async (req, res, next) => {
	try {
		res.json(await user_service.serviceList())
	} catch (err) {
		next(err)
	}
}

exports.sameService = async (req, res, next) => {
	try {
		res.json(await user_service.listSameService(req.body.service))
	} catch (err) {
		next(err)
	}
}

exports.create = async (req, res, next) => {
	try {
		const { password} = req.body
		let { req_type } = req.body
		const password_hash = await bcrypt.hash(password, 10)
		delete req.body.password
		delete req.req_type
		req.body.password_hash = password_hash
		if (req_type == undefined) req_type = 'create_user'
		const user = await user_service.create(req_type, req.body)
		return res.status(201).json(user)
	} catch (err) {
		next(err)
	}
}

exports.validate = async (req, res, next) => {
	try {
		if (!req.body.status || !req.body.request_id) {
			return res.json({error : "do not have the requested data"})
		}
		await user_service.validation(req.body.request_id, req.body.status)
		return res.json({success : `request set to ${req.body?.status}`})
	} catch (err) {
		next(err)
	}
}

exports.update = async (req, res, next) => {
	try {
		const {mail, ...data} = req.body
		const usr = await user_service.getByMail(mail)
		const {id_} = usr

		if (usr.account_status == 'pending' && data.account_status == 'blocked') {
			const user = await user_service.delete(id_)
		} else {
			const user = await user_service.modify(id_, data)
		}
	} catch (err) {
		next(err)
	}
}

exports.find = async (req, res, next) => {
	try {
		const user = await user_service.getId(req.body.id_)
		res.status(302).json(user)
	} catch (err) {
		next(err)
	}
}

exports.log = async (req, res, next) => {
	try {
		const { password, mail } = req.body
		const user = await user_service.getByMail(mail)
		const SECRET = process.env.JWT_SECRET

		if (!user || !(await bcrypt.compare(password, user.password_hash) )) {
			return res.status(401).json({message : "invalid credentials"})
		}
		if (user.account_status == "pending"){
			return res.status(401).json({message : "account validation is still pending"})
		} else if (user.account_status == "blocked") {
			return res.status(401).json({message : "this account is blocked"})
		}

		const token = jwt.sign({id_ : user.id_}, SECRET, {expiresIn : '2h'})
		res.json({token})

	} catch (err) {
		next(err)
	}
}

exports.me = async (req, res, next) => {
	try {
		const user = await user_service.getId(req.user.id_)
		if (!user) return res.status(401).json({ message: 'Unauthorized' })

		res.json({ id: user.id_, name: user.name_, role: user.account_role, regime: user.regime_, service : user.services })
	} catch (err) {
		next(err)
	}
}

exports.subordinates = async (req, res, next) => {
	try {
	  const userId = req.user.id_;

	  const subordinates = await user_service.subordinates(userId)

	  res.json(subordinates);
	} catch (err) {
	  next(err);
	}
};

exports.potentialSuperior = async (req, res, next) => {
	try {
		const serviceID = req.body?.service_id
		if (!serviceID) {
			res.json({error : "no service sent"})
		} else {
			const workers = await user_service.workers(serviceID)
			res.json(workers)
		}
	} catch (err) {
		next(err)
	}
}

exports.listPendingAccount = async (req, res, next) => {
	try {
		const userId = req.user.id_;
		const user = await user_service.getId(userId)

		const waiting = ["rh", "admin"].includes(user.account_role)
										? await user_service.listAllPendingAccount()
										: await user_service.listPendingAccount(userId)

		res.json(waiting)

	} catch (err) {
		next(err)
	}
}
 
exports.myInfos = async (req, res, next) => {
	try {
		const userId = req.user.id_
		const me = await user_service.informations(userId)
		res.json(me)
	} catch (err) {
		next(err)
	}
}

exports.forgotPSWD = async (req, res, next) => {
	try {
		if (!req.body.mail) { res.json({error : "no email sent"}) }

		const user = await user_service.getMail(req.body.mail)

		if (!user?.mail_) {
			res.json({error : "user not found"})
		} else {
			const {mail} = req.body
			mail_service.notify(mail)
			res.json({succes : `email sent to ${mail}`})
		}
	} catch (err) {
		next(err)
	}
}

exports.verifyMail = async (req, res, next) => {
	try {
		const {email, code} = req.body
		const verified = await mail_service.verify(email, code)
		if (!verified) {
		  return res.status(400).json({ error: "Invalid or expired code" });
		}
		return res.json({success : "mail verified"})
	} catch (err) {
		next(err)
	}
}

exports.changePSWD = async (req, res, next) => {
	try {
		const {mail, password} = req.body
		const password_hash = await bcrypt.hash(password, 10)

		await user_service.changePSWD(mail, password_hash)
		return res.json({success : `password changed successfully for ${mail}`})
	} catch (err) {
		next(err)
	}
}

/*===============================================
			user notifications controller + seervice
			//to do : separate them
================================================*/

exports.listNotifications = async (req, res, next) => {
  try {
    const userId = req.user.id_;

    const notifs = await prisma.notification.findMany({
      select : {
      	notif_id : true,
      	notif_type : true,
      	message : true,
      	sender_id : true,
      	created_at : true,
      	permit : true,
      },
      where: { user_id: userId, read_at : null },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    res.json(notifs);
  } catch (err) {
    next(err);
  }
};

exports.unreadCount = async (req, res, next) => {
  try {
    const userId = req.user.id_;

    const unread = await prisma.notification.count({
      where: { user_id: userId, read_at: null },
    });

    res.json({ unread });
  } catch (err) {
    next(err);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    const userId = req.user.id_;
    const notifId = Number(req.body.id);

    // the user_id filter makes sure nobody can touch another user's rows
    const result = await prisma.notification.updateMany({
      where: { notif_id: notifId, user_id: userId, read_at: null },
      data: { read_at: new Date() },
    });

    // result.count = number of rows updated (0 = not found or already read)
    res.json({ updated: result.count });
  } catch (err) {
    next(err);
  }
};
	
exports.markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user.id_;

    const result = await prisma.notification.updateMany({
      where: { user_id: userId, read_at: null },
      data: { read_at: new Date() },
    });

    res.json({ updated: result.count });
  } catch (err) {
    next(err);
  }
};
