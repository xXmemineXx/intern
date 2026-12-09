import {useOutletContext} from 'react-router-dom'
import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {useClickOutside} from '@/hooks/clickEvent'
import {uploadFiles} from '@/services/basicFunctions'
 
import Input from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import {pendingAccounts, pendingReviews, pendingPermits, getFiles, authorize} from '@/services/leave'

import {ReviewCard} from '@/components/cards/reviewCard'
import {PermitCard} from '@/components/cards/permitCard'
import {ReqCard} from '@/components/cards/requestCard'
import {FileCard} from '@/components/cards/fileCard'

import '@/styles/activity.css'

export default function () {
	const [pendings, setPendings] = useState([])
	const [reviews, setReviews] = useState([])
	const [files, setFiles] = useState([])

	const [list, setList] = useState(false)
	const {user, followed, follow} = useOutletContext()
	const ref = useRef(null)
	const focusRef = useRef(null)

	function findInPendings(arr, id) {
		return arr.find(item => item.req_content.id_ == id)
	}


	function findInPermits(arr, id) {
		console.log(arr.find(item => item.permit_id == id))
		return arr.find(item => item.permit_id == id)
	}

	if (followed?.permit && followed?.notif_id){
		const target = findInPermits(reviews, followed?.permit)
		follow(target)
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
						<p className="add"
							onClick={() => follow([])}> 
							new permit 
						</p>
					</div>
					<div>
						<p className="add"
							onClick={() => follow(reviews?.[0])}> 
							review 
						</p>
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
						contents={pendings.map(s => ({ id : s.request_id, object: s }))}
						focus={follow}
			/>

			<div className={followed ? "glass" : "default"}>
				<div className="notifPopup"
					 ref={focusRef}>

					<div className="close" onClick={() => follow(null)}>
						<p> X </p>
					</div>

					{ followed
							? <div className="activeContent">
								<View followed={followed} follow={follow}/>
							  </div>

							: ""
					}

				</div>
			</div>
			<div className="overflow"/>
		</div>
	)
}

function View({followed, follow}) {
	const today = new Date().toLocaleDateString('en-CA')

	const [date, setDate] = useState(today)
	const [special, setSpecial] = useState(false)

	const [permitType, setPermitType] = useState([])


	let viewd = ""

	const handleUpload = async () => {
	  try {
	    const data = await uploadFiles(items.map((i) => i.file));
	    console.log(data);
	    setItems([]);
	  } catch (err) {
	    console.error(err.response?.data || err.message);
	  }
	};

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await pendingReviews()
	      if (active) setPermitType(data ?? [])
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

	if (followed?.permit){
		viewd = <div>
			<p className="focusHeader">REVIEWING A PERMIT </p>
			<p className="add submit"> submit </p>
			<p>  prvious review on for this permit </p>
			<div className="links">
				<p className="head"> joint files </p>
				<div className="strip">
					<FileCard className="file"> a file 1</FileCard>
					<FileCard className="file"> a file 2</FileCard>
					<FileCard className="file"> a file 3</FileCard>
					<FileCard className="file"> a file 4</FileCard>
					<FileCard className="file"> a file 4</FileCard>
					<FileCard className="file"> a file 4</FileCard>
				</div>
			</div>
		</div>

	} else if(followed?.req_content) {
		const rv = followed.req_content
		let type = followed.req_type
		let v

		if (type == "create_user") {
			v = " account validation request for "
		} else if (type == "block_user") {
			v = "account blockage request for"
		}

		viewd = <div>
			<p>  </p>
			<div className="review">
				<p> {v} </p>
				<p> name : {rv.name_} </p>
				<p> firstname : {rv.firstname_} </p>
				<p> mail : {rv.mail_} </p>
			</div>
			<div className="inlineOpt">
				<Button
					shown="approve"
					callback={() => {
						authorize({request_id : followed.request_id, status : "approved"})
						follow(null)
					}}
				/>
				<Button
					shown="decline"
					callback={() => {
						authorize({request_id : followed.request_id, status : "declined"})
						follow(null)
					}}
				/>
			</div>
		</div>

	} else {
		viewd = <div className="newPermit">
			<p className="add submit"> submit </p>
			<p> new permit </p>

			<Input 
				name="type"
				type="select"
				label="permit type"
			/>

			<Input
				name="special"
				label="special request"
				options={[
						{value : false, label : 'yes'},
						{value : true, label : 'no'},
					]}
				onChange={ e => setSpecial(e.target.value === "true")}
				type="select"
			/>

			<Input
				type="date"
				name ="start"
				label="start date"
				value={date}
            	min={new Date().toISOString().split('T')[0]}
				onChange={(e) => setDate(e.target.value)}
			/>

			<Input
				name="duration"
				label="duration"
				type="text"
			/>

			<div className="links">
				<Input type="file"
					label="Add files"
					accept="image/*,.pdf"
					onChange={e => setFiles(e.target.value)} />
			</div>
		</div>
	}

	return (
		<div className="focusedContent">
			{viewd}
		</div>
	)
}