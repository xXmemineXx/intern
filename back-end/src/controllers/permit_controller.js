const permit_service = require('../services/permit_services')

exports.list = async (req, res, next) => {
	try {
		const id = req.user.id_
		return await permit_service.list(id)
	} catch (err) {
		throw err
	}
}

exports.type = async (req, res, next ) => {
	try {
		const permits = await permit_service.getTypes()
		return permits
	} catch (err) {
		throw (err)
	}
}