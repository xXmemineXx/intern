import {getSubordinates} from '@/services/leave'

import {useState, useEffect} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {Card} from '@/components/cards/userCard'

export default function Dashboard() {
	const [subordinates, setSubordinates] = useState([])

	useEffect(() => {
	async function load() {
	  try {
	    const data = await getSubordinates()
	    setSubordinates(data ?? [])
	  } catch (err) {
	    console.error(err)
	  }
	}
	load()
	}, [])

	return (
		<div className="content">
			<p> dashboard </p>
			<Horizontal 
				contentType={Card} 
				label="subordonates" 
				contents={subordinates.map(s => ({ id: s.id_, object: s }))}/>
		</div>
	)
}