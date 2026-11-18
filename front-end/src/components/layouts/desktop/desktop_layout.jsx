import {useState, useEffect} from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import Input from '@/components/buttons and fields/input'
import {Sign_in, Sign_up} from '@/components/pages/authentication'
import {Bar}  from '@/components/navigation/nav_bar'
import Button from '@/components/buttons and fields/button'

import {useClickOutside} from '@/hooks/clickEvent'

import home from '@/assets/home.png'
import account from '@/assets/user.png'
import notification from '@/assets/bell.png'
import logout from '@/assets/logout.png'
import add from '@/assets/add-B.png'
import historyImg from '@/assets/history-B.png' 

export function DLayout({ user, onLogin, onLogout }) {
	const divClass = user ? "background" : "LogBackground"

	return (
		<div className={divClass}>
			{user
				? <MainPage user={user}
							onLogout={onLogout}/>
				: <Log onLogin={onLogin} />}
		</div>
	)
}

function MainPage({user, onLogout, onSwitch}) {
	const [showBar, setShowbar] = useState(false)
	const navigate = useNavigate()
	let Nav = <div></div>

	if (user.poste == "rh") {
		Nav = <Bar direction="left"
				objects={[
					{ id: 'home', options: 'home', image: home, callback: () => navigate('/'), img: true },
					{ id: 'history', options: 'history', image: historyImg, callback: () => navigate('/history'), img: true },
					{ id: 'add', options: 'add', image: add, callback: () => navigate('/permit'), img: true },
				]}/>

	} else if (user.poste == "admin") {
		Nav = <Bar direction="left"
				objects={[
					{ id: 'home', options: 'home', image: home, callback: () => navigate('/'), img: true },
					{ id: 'history', options: 'history', image: historyImg, callback: () => navigate('/history'), img: true },
					{ id: 'add', options: 'add', image: add, callback: () => navigate('/permit'), img: true },
				]}/>

	} else {
		Nav = (
			<Bar direction="left"
				objects={[
					{ id: 'home', options: 'home', image: home, callback: () => navigate('/'), img: true },
					{ id: 'history', options: 'history', image: historyImg, callback: () => navigate('/history'), img: true },
					{ id: 'add', options: 'add', image: add, callback: () => navigate('/permit'), img: true },
				]}/>
		)
	}

	const ref = useClickOutside(() => {
		setShowbar(false)
	})

	return (
		<div>
			{Nav}
			<Bar direction="top"
				objects={[
					{ id: 'search', options: 'search', content: <Input type="text" label="search" /> },
					{ id: 'notification', options: 'notification', image: notification },
					{ id: 'user', options: 'user', image: account, callback: () => setShowbar(s => !s) , ref : ref},
				]}
			/>

			<div className="notification">
				
			</div>
			<div className={showBar ? "user showBar" : "user"} ref={ref}>
				<div>
					<p> im : {user.id}</p>
					<p> name : {user.name}</p>
				</div>
				<div>
					<img src={account}/>
					<div className="logout"
						 onClick={onLogout}>
						<p> log out </p>
						<img src={logout}/>
					</div>
				</div>
			</div>

			<main className="page_slot">
				<Outlet />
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
									<p> {request.id_} </p>
								</div> 
							 : ""}
					<Button callback={() => setRequest(null)}
							shown="close"/>
				</div>
			</div>
		</div>
	)
}