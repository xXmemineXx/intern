import '@/styles/component style/cards.css'

export function PermitCard({object, isVertical, callback}) {
	return (
		<div className="card CC" 
			 onClick={() => callback?.(object)}>
			<p> i am supposed to be a permit card </p>
		</div>
	)
}