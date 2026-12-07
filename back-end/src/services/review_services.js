const prisma = require('../prisma')

exports.getId = async (id) => prisma.review.findUnique({where : {id}})

exports.assess = async (id, data) => prisma.review.update({
	where : {id},
	data : {data}
})

exports.listPending = async (id) => {
	try {
		return await prisma.review.findMany({
			select : {
				permit : {
					select : {
						permit_id : true,
						submit_date : true,
						leave_start : true,
						special_permit : true, 
						leave_duration : true,
						permit_status : true,
						permit_type : true,
						account : {
							select : {
								name_ : true,
								firstname_ : true,
								regime_ : true,
								poste : true,
								services : {
									select : {
										service_initials : true,
									},
								},
							},
						},
					},
				},
				permit_id : true,
				review_id : true,
				reviewer : true,
			},
			where : {
				status : "waiting",
				reviewer : id,
			},
		})
	} catch (err) {
		throw err
	}
}