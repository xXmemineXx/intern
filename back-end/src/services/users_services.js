const prisma = require('../prisma');

exports.list = async() => prisma.users.findMany();

exports.getId = async (id) => prisma.users.findUnique({
	where : {id_ : id} 
})

exports.create = async (reqType, content) => {
  try {
    return await prisma.requests.create({
      data: {
        req_type: reqType,
        req_content: content,
      },
    })
  } catch (err) {
    throw err
  }
}

exports.modify = async (id, status) => {
  try {
    if (!['approved', 'declined'].includes(status)) {
      throw new Error('invalid status')
    }

    return await prisma.requests.update({
      where: { request_id: Number(id) },
      data: { status },
    })
  } catch (err) {
    throw err
  }
}

exports.delete = async (id) => {
	try {
		return await prisma.users.delete({
			where : {id_ : id}
		})
	} catch (err) {
		throw (err)
	}
}

exports.subordinates = async (id) => {
  try {
    const subordinates = await prisma.$queryRaw`
      SELECT * FROM get_subordinates(${id}::varchar)
    `;
    return subordinates
  } catch (err) {
    throw (err)
  }
}