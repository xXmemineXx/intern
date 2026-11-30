import {useState, useEffect, useRef} from 'react'
import {getNotifications, countUnreaded, markAsRead, markAllAsRead} from '@/services/leave'
import { Outlet, useNavigate } from 'react-router-dom'
import {Sign_in, Sign_up} from '@/components/pages/authentication'
import {Bar}  from '@/components/navigation/nav_bar'

import Input from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import NotifCard from '@/components/cards/notificationCard'

import {useClickOutside} from '@/hooks/clickEvent'

import home from '@/assets/home.png'
import account from '@/assets/user.png'
import notification from '@/assets/bell.png'
import unread from '@/assets/notification.png'
import logout from '@/assets/logout.png'
import add from '@/assets/add-B.png'
import historyImg from '@/assets/history-B.png' 

export function DLayout({ user, onLogin, onLogout, followed, follow }) {
	const divClass = user ? "background" : "LogBackground"

	return (
		<div className={divClass}>
			{user
				? <MainPage user={user}
							onLogout={onLogout}
							followed={followed}
							follow={follow}/>
				: <Log onLogin={onLogin} />}
		</div>
	)
}

function MainPage({user, onLogout, onSwitch, followed, follow}) {

	const [showLogout, setShowLogout] = useState(false)
	const [showBar, setShowbar] = useState(false)
	const [showNotifs, setShowNotifications] = useState(false)
	const [unreadCount, setUnreadCount] = useState(null)
	const [notifications, setNotifications] = useState([])
	const navigate = useNavigate()

	const refNotif = useRef(null)
	const refNotifDiv = useRef(null)
	const refUser = useRef(null)
	const refUserDiv = useRef(null)

	let Nav = <div></div>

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

	useClickOutside(() => {
		setShowNotifications(false)
	}, [refNotif, refNotifDiv])

	useClickOutside(() => {
		setShowbar(false)
		setShowLogout(false)
	}, [refUser, refUserDiv])

	let notifImage = (notifications && notifications[0]?.notif_id !== undefined) ? unread :  notification

	let notif = <div  className="navContent">
					<p> {unreadCount?.unread > 0 ? unreadCount.unread : ""} </p>
					<img src={notifImage}/>
				</div>

	return (
		<div className="MainPage">
			<Bar direction="left"
				objects={[
					{ id: 'home', options: 'home', image: home, callback: () => navigate('/'), img: true },
					{ id: 'permit', options: 'permit', image: historyImg, callback: () => navigate('/permit'), img: true },
					{ id: 'activity', options: 'activity', image: add, callback: () => navigate('/activity'), img: true },
				]}
			/>

			<Bar direction="top"
				objects={[
					{ id: 'search', options: 'search', content: <Input type="text" label="search" /> },
					{ id: 'notification', options: 'notification', content: notif, callback : () => setShowNotifications(s => !s), ref : refNotif},
					{ id: 'user', options: 'user', image: account, callback: () => setShowbar(s => !s), ref : refUser},
				]}
			/>

			<div className={showNotifs ? "notification showBar" : "notification"} ref = {refNotifDiv}>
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


			<div className={showBar ? "user showBar" : "user"}
				 ref = {refUserDiv}>
				<div>
					<p>IM : {user.id}</p>
					<p>name : {user.name}</p>
				</div>
				<div className="usrParam">
					<img src={account} onClick={() => setShowLogout(s => !s)}/>
					{showLogout ? <div className="logoutM toogled">
										<div className="parameters">
					 						<p onClick={() => navigate('/profile')} className="POption"> profile </p>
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

			<main className="page_slot">
				<Outlet context= {{user, followed}}/>
			</main>
		</div>
	)
}

function Log({onLogin}) {
	const [login, setLogin] = useState(false)

	const [request, setRequest] = useState(null)

	return (
		<div className={login ? "is_signup log_screen" : "is_signin log_screen"}>
				<Sign_in on_switch={() => setLogin(true)}
						 onSuccess={onLogin}/>
				<Sign_up className="scrollable" 
						 on_switch={() => setLogin(false)}
						 onSuccess={setRequest}/>
					
			<div className="present">
				<h1> welcome </h1>
				<h2> log in to continue </h2>
				<h2> {login ? "sign up" : "sign in"} </h2>
			</div>

			<div className={request ? "glass" : "default"}>
				<div className="notifPopup">
					{request ? <div>
									<p> account creation request for : {request.req_content.name_} {request.req_content.firstname_} </p>
									<p> sent successfully to the RH and the superior </p>
									<p> with the following informations  </p>
									<br/>
								</div>
							 : ""}
					<Button callback={() => setRequest(null)}
							shown="close"/>
				</div>
			</div>
		</div>
	)
}