import {useOutletContext} from 'react-router-dom'
import {useState, useEffect, useRef} from 'react'
import {Horizontal} from '@/components/layouts/container/flexContainer'
import {useClickOutside} from '@/hooks/clickEvent'
import {uploadFiles} from '@/services/basicFunctions'
 
import Input from '@/components/buttons and fields/input'

import {pendingAccounts, pendingReviews, pendingPermits, getFiles} from '@/services/leave'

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
						contents={pendings.map(s => ({ id : s.id_, object: s }))}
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
								<View followed={followed}/>
							  </div>

							: ""
					}

				</div>
			</div>
			<div className="overflow"/>
		</div>
	)
}

function View({followed}) {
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
		viewd = <div>
			<p> you are reviewing a request </p>
		</div>

	} else {
		viewd = <div className="newPermit">
			<p> new permit </p>
			<p className="add submit"> submit </p>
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