import {useState, useEffect} from 'react'
import {timeAgo} from '@/services/basicFunctions'

import '@/styles/component style/cards.css'

export default function Notif({object, callback}) {
	const type = object.notif_type

	let header = ""

	switch (type) {
		case "account_request" :
			header = "account request"
			break
		case "review_request" :
			header = "review request"
			break
		case "permit_accordee" :
			header = "permit validated"
			break
		case "permit_refusee" : 
			header = "permit declined"
			break
	default:
		console.log("error somewhere")
	}

	return (
		<div className="notificationCard"
			 onClick={()  => callback?.(object)}>
			<div className="notifHead">
				<p> {header.toUpperCase()} </p>
				<p className="sender"> from : {object?.sender_id} </p>
			</div>
			<div className="notifBody">
				<p> {object.message} </p>
				<p className="time"> {timeAgo(object.created_at)} </p>
			</div>
		</div>
	)
}