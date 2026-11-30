import { useOutletContext } from 'react-router-dom'
 
import {getSubordinates, getSameService} from '@/services/leave'

import {useClickOutside} from '@/hooks/clickEvent'

import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {Card} from '@/components/cards/userCard'
import Button from '@/components/buttons and fields/button.jsx'

export default function Dashboard() {
	const [popup, setPopup] = useState(null)

	const {user} = useOutletContext()
	const [subordinates, setSubordinates] = useState([])
	const [coworkers, setCoworkers] = useState([])

	const service = `personnel from ${user.service.service_initials}`
	const ref = useRef(null)

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function loadSub() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await getSubordinates()
	      if (active) setSubordinates(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  async function loadCoworkers() {
	  	if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const req = {service : user.service.service_id} 
	      const data = await getSameService(req)
	      if (active) setCoworkers(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  loadSub()
	  loadCoworkers()
	  const id = setInterval(loadSub, 30000)
	  const id2 = setInterval(loadCoworkers, 30000)
	  window.addEventListener('focus', loadSub)
	  window.addEventListener('focus', loadCoworkers)

	  return () => {
	    active = false
	    clearInterval(id)
	    clearInterval(id2)
	    window.removeEventListener('focus', loadSub)
	    window.removeEventListener('focus', loadCoworkers)
	  }
	}, [])

	useClickOutside(() => {
		setPopup(false)
	}, [ref])

	return (
		<div className="content">
			<div className={popup ? "glass" : "default"}>
				<div className="notifPopup"
					 ref={ref}>
					{popup
						? <div>
							<p> {popup.id_} </p>
						  </div>
						: ""
					}
				<Button shown="close"
						callback={() => setPopup(null)}/>
				</div>
			</div>

			<p> WELCOME TO YOUR DASHBOARD :  {user.name}</p>
			<Horizontal 
				ContentType={Card} 
				label="subordonates" 
				contents={subordinates.map(s => ({ id: s.id_, object: s }))}
				focus={setPopup}
			/>
			<Horizontal
				ContentType={Card}
				label={service}
				contents={coworkers.map(s => ({ id : s.id_, object: s }))}
				focus={setPopup}
			/>
			<div className="overflow"/>
		</div>
	)
}