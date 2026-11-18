import api from './api'

/*================================================
					users routes
=================================================*/

export async function search(data) {
	const res = await api.post('/users/find', data)
	return res.data
}

export async function authMe() {
	if (!localStorage.getItem('token')) return 
	const res = await api.get('/users/me')
	return res.data
}

export async function signUp(data) {
	const res = await api.post('/users/', data)
	return res.data
}

export async function getSubordinates() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/users/subordinates')
	return res.data
}

/*=====================================================
					notification routes
======================================================*/

export async function getNotifications() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/users/notifications/')
	return res.data
}

export async function countUnreaded() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/users/notifications/count')
	return res.data
}

export async function markAsRead() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/users/notifications/mark')
	return res.data
}

export async function markAllAsRead() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('users/notifications/markAll')
	return res.data
}