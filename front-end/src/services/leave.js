import api from './api'

/*================================================
					users routes
=================================================*/

export async function profile() {
	if (!localStorage.getItem('token'))  return
	const res = await api.post('/users/me/profile')
	return res.data
}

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

export async function getSameService(data) {
	if (!localStorage.getItem('token')) return
	const res = await api.post('/users/services/', data)
	return res.data
}

export async function getServices() {
	const res = await api.get('/users/services')
	return res.data
}

export async function getWorkers(data) {
	const res = await api.post('/users/services/nameOnly', data)
	return res.data
}

export async function getVerfificationCode(data) {
	const res = await api.post('/users/forgotPSWD', data)
	return res.data
}

export async function verifyCode(data) {
	const res = await api.post('/users/verifyCode', data)
	return res.data
}

export async function updatePSWD(data) {
	const res = await api.post('/users/update/password', data)
	return res.data
}

export async function authorize(data) {
	if (!localStorage.getItem('token')) return
	const res = await api.post('/users/validate', data)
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

export async function markAsRead(data) {
	if (!localStorage.getItem('token')) return
	const res = await api.post('/users/notifications/mark', data)
	return res.data
}

export async function markAllAsRead() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('users/notifications/markAll')
	return res.data
}

/*=======================================================================
							requests routes
========================================================================*/

export async function pendingAccounts() {
	if (!localStorage.getItem('token')) return
	const res = await api.post('/users/listValidation')
	return res.data
}

/*=======================================================================
							review routes
========================================================================*/

export  async function pendingReviews() {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/review/pending')
	return res.data
}

/*===========================================================================
							permit routes
============================================================================*/

export async function pendingPermits(data) {
	if (!localStorage.getItem('token')) return
	const res = await api.get('/permit/waiting', data)
	return res.data
}

export async function getFiles(data) {
	if (!localStorage.getItem('token')) return
	const res = await api.post('/permit/files', data)
	return res.data
}

export async function submitPermit(data) {
	if (!localStorage.getItem('token')) return
		const res = await api.post('/permit/submit', data)
	return res.data
}