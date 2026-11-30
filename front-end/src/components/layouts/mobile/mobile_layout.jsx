import { Sign_in, Sign_up } from '@/components/pages/authentication.jsx'
import {useState, useEffect, useRef} from 'react'
import {useNavigate, Outlet} from 'react-router-dom'
import {getNotifications, countUnreaded, markAsRead, markAllAsRead} from '@/services/leave'

import NotifCard from '@/components/cards/notificationCard'
import {useClickOutside} from '@/hooks/clickEvent'

import {Floating, Bar} from '@/components/navigation/nav_bar'
import Input from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import home from '@/assets/home.png'
import account from '@/assets/user.png'
import notification from '@/assets/bell.png'
import unread from '@/assets/notification.png'
import logout from '@/assets/logout.png'
import add from '@/assets/add-B.png'
import historyImg from '@/assets/history-B.png' 

export function MLayout( { user, onLogin, onLogout } ) {
	let divClass = user ? "background" : "logBackground"
	return (
		<div className={divClass}>
			{user 
				? <MainPage_M onLogout={onLogout}
							  user={user}/> 
				: <Log_M onLogin={onLogin}/>}
		</div>
	)
}

function MainPage_M({onLogout, user}) {
	const [showUser, setShowUser] = useState(false)
	const [showNotif, setShowNotif] = useState(false)

	const [showLogout, setShowLogout] = useState(false)
	const [notifications, setNotifications] = useState([])
	const [unreadCount, setUnreadCount] = useState(null)
	const navigate = useNavigate()

	const refNotif = useRef(null)
	const refNotifDiv = useRef(null)
	const refUser = useRef(null)
	const refUserDiv = useRef(null)

	useClickOutside(() => {
		setShowNotif(false)
	}, [refNotif, refNotifDiv])

	useClickOutside(() => {
		setShowUser(false)
		setShowLogout(false)
	}, [refUser, refUserDiv])

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await getNotifications()
	      if (active) setNotifications(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  load()
	  const id = setInterval(load, 15000)
	  window.addEventListener('focus', load)

	  return () => {
	    active = false
	    clearInterval(id)
	    window.removeEventListener('focus', load)
	  }
	}, [])

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await countUnreaded()
	      if (active) setUnreadCount(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  load()
	  const id = setInterval(load, 15000)
	  window.addEventListener('focus', load)

	  return () => {
	    active = false
	    clearInterval(id)
	    window.removeEventListener('focus', load)
	  }
	}, [])

	let notifImage = (notifications && notifications[0]?.notif_id !== undefined) ? unread :  notification

	let notif = <div  className="navContent">
					<p> {unreadCount?.unread > 0 ? unreadCount.unread : ""} </p>
					<img src={notifImage}/>
				</div>

	return (
		<div>
			<Bar direction="top"
				objects={[
					{ id: 'notification', options: 'notification', content: notif , callback: () => setShowNotif(s => !s) , img : true, ref : refNotif},
					{ id: 'user', options: 'user', image: account, callback: () => setShowUser(s => !s) , img : true, ref : refUser},
				]}
			/>

			<Floating objects={[
				{id : 'home', image : home, callback : () => navigate('/'), img : true},
				{id : 'history', image : historyImg, callback : () => navigate('/permit'), img : true},
				{id : 'add', image : add, callback : () => navigate('/activity'), img : true},
			]}/>

			<div className={showUser ? "userPane" : "hiddenPan"} ref={refUserDiv}>
				<div>
					<p>IM : {user.id}</p>
					<p>name : {user.name}</p>
				</div>
				<div className="usrParam">
					<img src={account} onClick={() => setShowLogout(s => !s)}/>
					{showLogout ? <div className="logoutM toogled">
										<div className="parameters">
					 						<p onClick={() => {navigate('/profile') 
					 											setShowUser(false)}} 
					 							className="POption"> profile </p>
					 						<div onClick={onLogout}
					 							 className="logoutDiv POption">
												<p > log out </p>
												<img src={logout}/>
					 						</div>
										</div>
									</div>

								: ""
					}
				</div>
			</div>

			<div className={showNotif ? "notifPan" : "hiddenPan"} ref = {refNotifDiv}>
				{(notifications && notifications[0]?.notif_id !== undefined)
								?   <div 
										onClick={() => {
											markAllAsRead()
											setShowNotifications(false)
										}}
									>
										<p className="add"> mark all as read </p>
									</div>
								:  ""
				}
				<div  className="notifContent">
					{(notifications && notifications[0]?.notif_id !== undefined)
								?	(notifications.map(o => (
									<NotifCard object={o}
											   callback={() => {
											   		navigate('/activity')
											   		setShowNotifications(false)
											   		markAsRead({id : o.notif_id})
											   		follow(o)
											   	}}/>
									)))
								: <p> no notification yet </p>
					}
				</div>
			</div>

			<main className="page_slot">
				<Outlet context={{user}}/>
			</main>
		</div>
	)
}

function Log_M({onLogin}) {
	const [login, setLogin] = useState(false)
	return (
		<div>
			{login ? <Sign_up on_switch={() => setLogin(false)}/> 
				   : <Sign_in on_switch={() => setLogin(true)}
				   			  onSuccess={onLogin}/>}
		</div>
	)
}