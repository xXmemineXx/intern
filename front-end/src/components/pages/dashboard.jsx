import { useOutletContext } from 'react-router-dom'
 
import {getSubordinates} from '@/services/leave'

import {useState, useEffect} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {Card} from '@/components/cards/userCard'

export default function Dashboard() {
	const {user} = useOutletContext()
	const [subordinates, setSubordinates] = useState([])

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await getSubordinates()
	      if (active) setSubordinates(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  load()
	  const id = setInterval(load, 30000)
	  window.addEventListener('focus', load)

	  return () => {
	    active = false
	    clearInterval(id)
	    window.removeEventListener('focus', load)
	  }
	}, [])

	return (
		<div className="content">
			<p> WELCOME TO YOUR DASHBOARD :  {user.name}</p>
			<Horizontal 
				ContentType={Card} 
				label="subordonates" 
				contents={subordinates.map(s => ({ id: s.id_, object: s }))}/>
		</div>
	)
}