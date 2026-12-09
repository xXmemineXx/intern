import {useState, useEffect, useRef} from 'react'
import {getNotifications, countUnreaded, markAsRead, markAllAsRead, getVerfificationCode, verifyCode, updatePSWD} from '@/services/leave'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {Sign_in, Sign_up} from '@/components/pages/authentication'
import {Bar}  from '@/components/navigation/nav_bar'

import Input from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import NotifCard from '@/components/cards/notificationCard'

import {useClickOutside} from '@/hooks/clickEvent'

import homeI from '@/assets/home.png'
import homeA from '@/assets/homeActive.png'
import activityI from '@/assets/activity.png'
import activityA from '@/assets/activityActive.png'
import permitI from '@/assets/permit.png'
import permitA from '@/assets/permitActive.png'

import logo from '@/assets/MFAlogo.jpeg'

import account from '@/assets/user.png'
import notification from '@/assets/bell.png'
import unread from '@/assets/notification.png'
import logout from '@/assets/logout.png'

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

	const [refreshCount, setRefreshCount] = useState(0)

	const navigate = useNavigate()

	const refNotif = useRef(null)
	const refNotifDiv = useRef(null)
	const refUser = useRef(null)
	const refUserDiv = useRef(null)

	const location = useLocation()

	let home = location.pathname == '/' ? homeA : homeI
	let permit = location.pathname == '/permit' ? permitA : permitI
	let activity = location.pathname == '/activity' ? activityA : activityI

	function removeFrom(arr, obj, setArr) {
		const index = arr.indexOf(obj)
		setArr ? setArr(arr.splice(index, 1)) : arr.splice(index, 1)
	}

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
					{id : 'home', options : "home", image : home, callback : () => navigate('/'), img : true, active : home == homeA},
				{id : 'permit', options : "permit", image : permit, callback : () => navigate('/permit'), img : true, active : permit == permitA},
				{id : 'activity', options : "activity", image : activity, callback : () => navigate('/activity'), img : true, active : activity == activityA},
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
											   		removeFrom(notifications, o, setNotifications)
											   		setRefreshCount(c => c + 1)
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
				<Outlet context= {{user, followed, follow}}/>
			</main>
		</div>
	)
}

function Log({onLogin}) {
	const [login, setLogin] = useState(false)
	const [sent, setSent] = useState(false)
	const [request, setRequest] = useState(null)

	const [error, setError] = useState('')
	const [newPswd, setNewPswd] = useState(false)

	const [mail, setMail] = useState(null)
	const [code, setCode] = useState(null)

	const [PSWD, setPSWD] = useState('')
	const [confirm, setConfirm] = useState('')

	const notifRef = useRef(null)

	useClickOutside(() => {
		setSent(false)
		setRequest(null)
		setNewPswd(false)
	}, [notifRef])

	function changePSWD() {
		setRequest({type : "forgotPSWD"})
	}

	return (
		<div className={login ? "is_signup log_screen" : "is_signin log_screen"}>
				<Sign_in on_switch={() => setLogin(true)}
						 onSuccess={onLogin}
						 changePSWD={changePSWD}/>
				<Sign_up className="scrollable" 
						 on_switch={() => setLogin(false)}
						 onSuccess={setRequest}
						 changePSWD={changePSWD}/>
					
			<div className="present">
				<h1> welcome </h1>
				<h2> {login ? "sign up" : "sign in"} </h2>
				<div className="logLogo">
					<img src={logo}/>
				</div>
				<p> connection restricted </p>
			</div>

			<div className={request ? "glass" : "default"}>
				<div className="notifPopup" ref={notifRef}>
					{request && !request?.type == "forgotPSWD" ? <div>
									<p> account creation request for : {request.req_content.name_} {request.req_content.firstname_} </p>
									<p> sent successfully to the RH and the superior </p>
									<p> with the following informations  </p>
									<br/>
								</div>
							 : ""}
					{request && request?.type == "forgotPSWD" && !newPswd
							? <div className="focusedContent pswdRecovery">
							    	<p> recorver your account via email </p>
							    	<Input
							    		name="email"
							    		label="email"
							    		type="email"
							    		onChange={ e => setMail(e.target.value)}
							    	/>
							    	{sent
							    		? <div>
							    			<p> enter the recovery code </p>
							    			<Input
							    				name="code"
							    				label="code"
							    				type="text"
							    				onChange={e => setCode(e.target.value)}
							    			/>
							    			<Button
							    				callback={() => {
							    					const err = verifyCode({mail : mail, code : code})?.error
							    					err ? setError(err) : setNewPswd(true)
							    				}}
							    				shown="submit"
							    			/>
							    		</div>
							    		: <div>
							    				<p> request a recovery password on this mail </p>
							    				<Button
							    					shown="request"
							    					callback={() => {
							    						getVerfificationCode({mail : mail})?.error ? setSent(false) : setSent(true)
							    					}}
							    				/>
							    				{error}
							    		  </div> 
							    	}
							  </div>

							: ""

					}

					{
						newPswd ? 
							<div className="focusedContent pswdRecovery">
								<p> enter your new password </p>
									<Input type="password"
										label="password"
										shown="password"
										onChange={e => setPSWD(e.target.value)}
									/>
								<p> confirm your password </p>
									<Input 
										label="password"
										type="password"
										shown="password"
										onChange={e => setConfirm(e.target.value)}
									/>
								<Button
									shown="submit"
									callback={() => {
										if(PSWD === confirm) {
										 updatePSWD({mail : mail, password : PSWD})?.error ? console.log("fahhh") : setSent(null)
										}
									}}
								/>
							</div>

							: ""
					}

					<Button callback={() => {
						setRequest(null)
						setSent(false)
						setNewPswd(false)
					}}
							shown="close"/>
				</div>
			</div>
		</div>
	)
}