const prisma = require('../prisma')

exports.list = async (id) => {
	try {
		return await prisma.permit.findMany({
			select : {
				permit_id : true,
				submit_date : true,
				leave_start : true,
				leave_duration : true,
				permit_status : true
			},
			where : {account_id : id}
		})
	} catch (err) {
		throw err
	}
}

exports.create = async (data) => {
	try {
		prisma.permit.create({data})
	} catch (err) {
		throw (err)
	}
}

exports.getId = async (id) => prisma.permit.delete({where : {id}})