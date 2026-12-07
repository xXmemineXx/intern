import '@/styles/component style/cards.css'

export function Card({object, isVertical, callback}) {
	return (
		<div className="card CC" 
			 onClick={() => callback?.(object)}>
			<div className="block">
				<p> IM : {object.id_} </p>
				<p> Name : {object.name_} </p>
				<p> Firstname : {object.firstname_} </p>
			</div>
			{isVertical 
				? ""
				: <div className="block">
					<p> regime : {object.regime_} </p>
					<p> role : {object.account_role} </p>
					<p> poste : {object.poste} </p>
				 </div> 
			}
		</div>
	)
}