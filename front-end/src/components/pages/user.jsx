import {useState, useEffect} from 'react'
import {useOutletContext} from 'react-router-dom'

import Button from '@/components/buttons and fields/button'

import {profile} from '@/services/leave'

import '@/styles/profile.css'

export default function User() {
	const [fUser, setFUser] = useState([])
	const {user} = useOutletContext()

	useEffect(() => {
		async function getProfile() {
			const informations = await profile()
			setFUser(informations)
		}
		getProfile()
	}, [])

	return (
		<div className="content">
			<h2> PROFILE </h2>
			<p> uuid : {fUser.id_} </p>
			<p> account : {fUser.account_status} </p>
			<div className="info">
				<div className="personal section">
					<h3> personal informations </h3>
					<p> name : {fUser.name_} </p>
					<p> firstname : {fUser?.firstname} </p>
					<p> phone : {fUser.phone_} </p>
					<p> email : {fUser.mail_} </p>
				</div>
				<div className="proffessional section">
					<h3> professional informations </h3>
					<p> regime : {fUser.regime_} </p>
					<p> service : {user.service.service_initials} </p>
					<p> poste : {fUser.poste} </p>
					<p> role :  {fUser.account_role} </p>
					<p> decision over subordinates permits : {fUser.decisional_power ? 'yes' : "no"} </p>
				</div>
				<div className="stats section">
					<h3> statistics </h3>
					<p> status :  </p>
					<p> leave taken : </p>
					<p> permit reviewed : </p>
					<p> reviews awaiting : </p>
					<p> request pending : </p>
					<h3/>
					<p> BALANCE </p>
					{
						Object.entries(fUser?.balance ?? {}).map(([key, value]) => (
							<p key={key}> for {key} : {value}j </p>
						))
					}
				</div>
			</div>
			<div className="inlineOpt">
				<Button shown="request updates"/>
				<Button shown="delete account"/>
			</div>
			<div className="overflow"/>
		</div>
	)
}