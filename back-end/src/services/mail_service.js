const nodemailer = require('nodemailer')
const dotenv = require('dotenv')
const codeHelper = require('../helpers/verification_code.js')

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

exports.notify = async (mail) => {
  const code = codeHelper.generateCode(mail)

  try {
    transporter.sendMail({
      from : `"MFA leave app" <${process.env.MAIL_USER}>`,
      to : mail,
      subject : "verification code",
      text : `we received your request, to continue and change your password use this mail verification code : ${code}.\nnote that it will expire in 10minutes.`
    })
  } catch (err) {
    throw err
  }
}

exports.verify = async (mail, input) => {
  try {
    const verified = await codeHelper.verifyCode(mail, input)
    if(verified) {
      return false
    }
    return true
  } catch (err) {
    throw err
  }
}