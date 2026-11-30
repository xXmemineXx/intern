import {useOutletContext} from 'react-router-dom'
import {useState, useEffect} from 'react'

import {Horizontal} from '@/components/layouts/container/flexContainer'

export default function History() {
	const {user} = useOutletContext()

	return (
		<div className="content">
			<Horizontal label="history of validated permit"/>
			<Horizontal label="permit you approved"/>
			{user.role == "rh"
						? <div>
							<Horizontal label="active permit for : "/>
						</div> 

						: ""
			}
		</div>
	)
}