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
    throw err
  }
}

exports.getByMail = async (mail) => {
  try {
    return await prisma.users.findUnique({
      select : {
        mail_ : true,
        id_ : true,
        password_hash : true,
      },
      where : {
        mail_ : mail
      }
    })
  } catch (err) {
    throw err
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
      SELECT * FROM get_subordinates(${id})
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

exports.listAllPendingAccount = async () => {
  try {
    const pendings = await prisma.requests.findMany({
      where : {
        status : "waiting"
      }
    })
    return pendings
  } catch (err) {
    throw err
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

exports.workers = async (service) => {
  try {
    const workers = await prisma.users.findMany({
      select : {
        id_ : true,
        name_ : true,
        firstname_ : true,
      },
      where : {
        service : service,
      }
    })
    return workers
  } catch (err) {
    throw (err)
  }
}

exports.changePSWD = async (mail, password) => {
  try {
    return await prisma.users.update({
      where : {
        mail_ : mail
      },
      data : {
        password_hash : password
      }
    })
  } catch (err) {
    throw (err)
  }
}

exports.validation = async (req_id, status) => {
  try {
    return await prisma.requests.update({
      data : {
        status : status
      },
      where : {
        request_id : req_id
      }
    })
  } catch (err) {
    throw (err)
  }
}
/*=====================================================
                  notification services
======================================================*/

