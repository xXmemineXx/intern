import api from './api'

export async function login(mail, password) {
	const res = await api.post('/users/login', { mail, password })
	localStorage.setItem('token', res.data.token)
	return res.data
}
