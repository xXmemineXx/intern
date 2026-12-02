import {useOutletContext} from 'react-router-dom'
import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {useClickOutside} from '@/hooks/clickEvent'

import {pendingAccounts, pendingReviews, pendingPermits} from '@/services/leave'

import {ReviewCard} from '@/components/cards/reviewCard'
import {PermitCard} from '@/components/cards/permitCard'
import {ReqCard} from '@/components/cards/requestCard'

import '@/styles/activity.css'

export default function () {
	const [pendings, setPendings] = useState([])
	const [reviews, setReviews] = useState([])

	const [viewed, setViewed] = useState(false)

	const [list, setList] = useState(false)
	const {user, followed, follow} = useOutletContext()
	const ref = useRef(null)
	const focusRef = useRef(null)

	function findInPendings(arr, id) {
		return arr.find(item => item.req_content.id_ == id)
	}

	if (followed?.permit && followed?.notif_id){
		console.log("searching a permit")
	} else if (followed?.notif_id) {
		const target = findInPendings(pendings ,followed?.sender_id)
		follow(target)
	}

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await pendingAccounts()
	      if (active) setPendings(data ?? [])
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
	      const data = await pendingReviews()
	      if (active) setReviews(data ?? [])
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
		setList(false)
	}, [ref])

	useClickOutside(() => {
		follow(null)
	}, [focusRef])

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
			<Horizontal label="permit awaiting reviews"
						ContentType={ReviewCard}
						contents={reviews.map(s => ({ id : s.id_, object: s }))}
						focus={follow}
						/>

			<Horizontal label="pending accounts"
						ContentType={ReqCard}
						contents={pendings.map(s => ({ id : s.id_, object: s }))}
						focus={follow}
			/>

			<div className={followed ? "glass" : "default"}>
				<div className="notifPopup"
					 ref={focusRef}>

					<div className="close" onClick={() => follow(null)}>
						<p> X </p>
					</div>

					{ followed?.req_content
							? <div className="requestContent">
								<p> id : {followed.req_content.id_} </p>
							  </div>
							: ""
					}

				</div>
			</div>
		</div>
	)
}