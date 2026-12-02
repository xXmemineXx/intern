import {timeAgo} from '@/services/basicFunctions'
import '@/styles/component style/cards.css'

export function ReqCard({object, isVertical, callback}) {
	const req = object.req_content

	const services = ["DSI", "RH"]

	return (
		<div className="card" 
			 onClick={() => callback?.(object)}>
			<div className="block">
				{!isVertical 
					? <div>
						<p> {req.name_} </p>
						<p> {req.firstname_} </p>
						<p> poste {req.poste} </p>
						<p> service : {services[req.service - 1]} </p>
						<p> from : {timeAgo(object.submit_date)}</p>
					</div>
					: <div>
						<p> {req.name_ + " " + req.firstname_} </p>
						<p> {req.poste + " " + services[req.service - 1]} </p>
						<p> from : {timeAgo(object.submit_date)}</p>
					</div>
				}
			</div>
			{isVertical 
				? ""
				: <div className="block">
					<p> email : {req.mail_} </p>
					<p> phone : {req.phone_} </p>
					<p> regime : {req.regime_} </p>
				 </div> 
			}
		</div>
	)
}