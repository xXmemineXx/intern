import '@/styles/component style/cards.css'

export function ReviewCard({object, isVertical, callback}) {
	return (
		<div className="card" 
			 onClick={() => callback?.(object)}>
			<p> i am supposed to be a review card </p>
		</div>
	)
}