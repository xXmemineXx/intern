const prisma = require('../prisma');

exports.list = async() => prisma.users.findMany();

exports.serviceList = async() => prisma.services.findMany();

exports.listSameService = async (service) => {
  try {
    return await prisma.users.findMany({
      select : {
        id_ : true,
        name_ : true,
        firstname_ : true,
        regime_ : true,
        account_role : true,
        poste : true,
      },
      where : {service : service}
    })
  } catch (err) {
    throw err
  }
}

exports.getId = async (id) => prisma.users.findUnique({
  select : {
    id_ : true,
    name_ : true,
    account_role : true,
    regime_ : true,
    service : true,
    password_hash : true,
    services : {
      select : {
        service_id : true,
        service_initials : true,
      },
    },
  },
	where : {id_ : id} 
})

exports.getMail = async (mail) => {
  try {
    return await prisma.users.findUnique({
      select : {
        mail_ : true,
      },
      where : {
        mail_ : mail
      }
    })

  } catch (err) {

  }

}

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

exports.listPendingAccount = async (id) => {
  try {
    const subordinates = await prisma.$queryRaw`
      SELECT * FROM get_subordinate_requests(${id}, 'waiting')
    `;
    return subordinates
  } catch (err) {
    throw (err)
  }
}

exports.informations = async (id) => {
  try {
    const me = await prisma.users.findUnique({
      where : {
        id_ : id
      }
    })
    return me
  } catch (err) {
    throw (err)
  }
}

/*=====================================================
                  notification services
======================================================*/

