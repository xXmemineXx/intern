import { Sign_in, Sign_up } from '@/components/pages/authentication.jsx'
import {useState, useEffect, useRef} from 'react'
import {useNavigate, Outlet, useLocation} from 'react-router-dom'
import {getNotifications, countUnreaded, markAsRead, markAllAsRead} from '@/services/leave'

import NotifCard from '@/components/cards/notificationCard'
import {useClickOutside} from '@/hooks/clickEvent'

import {Floating, Bar} from '@/components/navigation/nav_bar'
import Input from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import homeI from '@/assets/home.png'
import homeA from '@/assets/homeActive.png'
import activityI from '@/assets/activity.png'
import activityA from '@/assets/activityActive.png'
import permitI from '@/assets/permit.png'
import permitA from '@/assets/permitActive.png'


import account from '@/assets/user.png'
import notification from '@/assets/bell.png'
import unread from '@/assets/notification.png'
import logout from '@/assets/logout.png'

export function MLayout( { user, onLogin, onLogout, followed, follow } ) {
	let divClass = user ? "background" : "logBackground"
	return (
		<div className={divClass}>
			{user 
				? <MainPage_M onLogout={onLogout}
							  user={user}
							  followed={followed}
							  follow={follow}/> 
				: <Log_M onLogin={onLogin}/>}
		</div>
	)
}

function MainPage_M({onLogout, user, followed, follow}) {
	const [showUser, setShowUser] = useState(false)
	const [showNotif, setShowNotif] = useState(false)

	const [refreshCount, setRefreshCount] = useState(0)

	const [showLogout, setShowLogout] = useState(false)
	const [notifications, setNotifications] = useState([])
	const [unreadCount, setUnreadCount] = useState(null)
	const navigate = useNavigate()

	const refNotif = useRef(null)
	const refNotifDiv = useRef(null)
	const refUser = useRef(null)
	const refUserDiv = useRef(null)

	const location = useLocation()

	let home = location.pathname == '/' ? homeA : homeI
	let permit = location.pathname == '/permit' ? permitA : permitI
	let activity = location.pathname == '/activity' ? activityA : activityI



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
	}, [refreshCount])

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
	}, [refreshCount])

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
				{id : 'home', options : "home", image : home, callback : () => navigate('/'), img : true, active : home == homeA},
				{id : 'permit', options : "permit", image : permit, callback : () => navigate('/permit'), img : true, active : permit == permitA},
				{id : 'activity', options : "activity", image : activity, callback : () => navigate('/activity'), img : true, active : activity == activityA},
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
											setShowNotif(false)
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
											   		setShowNotif(false)
											   		markAsRead({id : o.notif_id})
											   		setRefreshCount(c => c + 1)
											   		follow(o)
											   	}}/>
									)))
								: <p> no notification yet </p>
					}
				</div>
			</div>

			<main className="page_slot">
				<Outlet context={{user, followed, follow}}/>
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