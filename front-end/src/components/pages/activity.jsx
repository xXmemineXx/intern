import {useOutletContext} from 'react-router-dom'
import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {useClickOutside} from '@/hooks/clickEvent'

import '@/styles/activity.css'

export default function activity() {
	const [list, setList] = useState(false)
	const {user} = useOutletContext()
	const {followed} = useOutletContext()
	const ref = useRef(null)
	const focusRef = useRef(null)

	useClickOutside(() => {
		setList(false)
	}, [ref])

	return (
		<div className="content">
			<p> THIS IS YOUR ACTIVITY BOARD : {user.name} </p>

			<div className="addList" ref={ref}>
				<p onClick={() => setList(s => !s)} className="add"> add item + </p>
				<div className={list ? "listed" : "listContainer"}>
					<div>
						<p className="add"> new permit </p>
					</div>
					<div>
						<p className="add"> review </p>
					</div>
				</div>
			</div>
			<Horizontal label="permit awaiting reviews"/>
			<Horizontal label="pending accounts"/>
		</div>
	)
}

function Action({object}) {
	const [popup, setPopup] = useState(false)

	useClickOutside(() => {
		setPopup(false)
	}, [focusref])

	return (<div className={popup ? "glass" : "default"}>
			<div className="notifPopup"
				 ref={focusRef}>
				{popup
					? <div>
						<p> {popup.id_} </p>
					  </div>
					: ""
				}
			<Button shown="close"
					callback={() => setPopup(null)}/>
			</div>
		</div>)
	
}