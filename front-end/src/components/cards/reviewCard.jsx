import '@/styles/component style/cards.css'
import {timeAgo} from '@/services/basicFunctions'

export function ReviewCard({object, isVertical, callback}) {
	const requester = object.permit.account

	const submitted = timeAgo(object.permit.submit_date)

	return (
		<div className={isVertical ? "reviewCard CC" :  "reviewCard CC verticalReview"}
			 onClick={() => callback?.(object)}>
			<div className="reviewHead">
				<p> pending review for {requester.name_ + " " + requester.firstname_} </p>
				<p> service : {requester.services.service_initials} </p>
				<p> poste : {requester.poste} </p>
				<p className="timeAgo"> {submitted} </p>
			</div>
			{
				!isVertical 
				? <div className="reviewInfo">
				  </div>
				: ""
			}
		</div>
	)
}