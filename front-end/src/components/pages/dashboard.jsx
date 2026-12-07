import { useOutletContext } from 'react-router-dom'
 
import {getSubordinates, getSameService, getServices} from '@/services/leave'

import {useClickOutside} from '@/hooks/clickEvent'

import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {Card} from '@/components/cards/userCard'
import Button from '@/components/buttons and fields/button.jsx'

import block from '@/assets/block.png'
import report from '@/assets/alert.png'

export default function Dashboard() {
	const [popup, setPopup] = useState(null)

	const {user} = useOutletContext()
	const [subordinates, setSubordinates] = useState([])
	const [coworkers, setCoworkers] = useState([])
	const [services, setServices] = useState([])

	const [serviceWorker, setServiceWorker] = useState(user.service.service_id)

	const service = (!["rh", "admin"].includes(user.role)) ? `personnel from ${user.service.service_initials}` : "personnel from : "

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
	      const req = {service : serviceWorker}
	      const data = await getSameService(req)
	      if (active) setCoworkers(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  async function loadServices() {
	  	if (document.hidden || !["rh", "admin"].includes(user.role)) return
	    try {
	      const data = await getServices()
	      if (active) setServices(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  loadSub()
	  loadCoworkers()
	  loadServices()
	  const id = setInterval(loadSub, 30000)
	  const id2 = setInterval(loadCoworkers, 30000)
	  const id3 = setInterval(loadServices, 30000)
	  window.addEventListener('focus', loadSub)
	  window.addEventListener('focus', loadCoworkers)
	  window.addEventListener('focus', loadServices)

	  return () => {
	    active = false
	    clearInterval(id)
	    clearInterval(id2)
	    clearInterval(id3)
	    window.removeEventListener('focus', loadSub)
	    window.removeEventListener('focus', loadCoworkers)
	    window.removeEventListener('focus', loadServices)
	  }
	}, [serviceWorker])

	useClickOutside(() => {
		setPopup(false)
	}, [ref])

	return (
		<div className="content">
			<div className={popup ? "glass" : "default"}>
				<div className="notifPopup"
					 ref={ref}>

				<div className="close" onClick={() => setPopup(false)}>
					<p> X </p>
				</div>
				{popup
					? <div className="focusedContent">
						<p> {popup.id_} </p>
						<p> name : {popup.name_}</p>
						<p> firstname : {popup.firstname_}</p>
					  </div>
					: ""
				}

				{user?.role == "rh" || user?.role == "admin" 
						? <div className="add remove">
							<p> block account </p>
							<img src={block}/>
						</div> 

						: <div className="add remove">
							<p> report </p>
							<img src={report}/>
						</div>
				}
				</div>
			</div>

			<p> WELCOME TO YOUR DASHBOARD :  {user.name}</p>
			<Horizontal 
				ContentType={Card} 
				label="subordonates" 
				contents={subordinates.map(s => ({ id: s.id_, object: s }))}
				focus={setPopup}
			/>
			{//(!["rh", "admin"].includes)}
			}
			<Horizontal
				ContentType={Card}
				label={service}
				contents={coworkers.map(s => ({ id : s.id_, object: s }))}
				focus={setPopup}
				contentToogle={services.map(o => ({header : o.service_initials, toogle : setServiceWorker, toogleItem : o.service_id}))}
				active={serviceWorker}
			/>
			<div className="overflow"/>
		</div>
	)
}