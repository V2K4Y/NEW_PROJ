import { Card } from "react-bootstrap";
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './ShimmerLoaderStyle.css';

const DailyNewsShimmerLoader = () => {
    return (
        <div className="conatiner">
            {/* Header */}
            <div className="without_cureved_header_style">
                <div className="row">
                        <div className="col-2">
                            <Skeleton height={30} count={1} />
                        </div>
                        <div className={`col-10 d-flex`}>
                            <Skeleton height={30} width={150} count={1} />
                        </div>
                </div>
            </div>
            <div style={{ padding: '8px' }} >
                {/* cards */}
                <div className="row">
                    {[...Array(5)].map((_, i) => (
                        <div key={i} className="col-12">
                            <Card className="mb-3" style={{ width: '100%' }}>
                                <Card.Body>
                                    <div className="text-center">
                                        <Skeleton count={2} height={30}/>
                                    </div>
                                    <div className="row my-3">
                                        <div className="col-12">
                                            <Skeleton height={200} width="100%" />
                                        </div>
                                    </div>
                                    <Skeleton count={4} />
                                    <Skeleton height={25} width={80} />
                                    <Skeleton height={1} count={1} />
                                    <Skeleton count={1} height={25} width={80}/>
                                </Card.Body>
                            </Card>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

export default DailyNewsShimmerLoader