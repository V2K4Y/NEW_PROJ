import React, { Component } from "react";
import { Card } from "react-bootstrap";
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './ShimmerLoaderStyle.css';

export default class AddMoreExamShimmerLoader extends Component {
    render() {
        return (
            <>
                {/* Header */}
                <div className="cureved_header_style">
                    <div className="row">
                        <div className="col-2">
                            <Skeleton height={30} count={1} />
                        </div>
                        <div className="col-8 ps-0">
                            <Skeleton height={30} count={1} />
                        </div>
                        <div className="col-2">
                            <Skeleton height={30} count={1} />
                        </div>
                    </div>
                </div>
                <div style={{ padding: '10px 15px 0 15px' }} >
                    <div className="row justify-content-between">
                        <div className="col-6 text-center"><Skeleton height={30} width="90%" /></div>
                        <div className="col-6 text-center"><Skeleton height={30} width="90%" /></div>
                    </div>
                    <Skeleton height={3} width="100%" />
                    {/* cards */}
                    <div className="row justify-content-evenly mt-3">
                        {[...Array(20)].map((_, i) => (
                            <div key={i} className="col-4 col-md-3 col-sm-3 d-flex align-items-stretch" style={{ padding: '0 10px' }}>
                                <Card className="mb-3" style={{ width: '100%', height: '108px' }}>
                                    <Card.Body>
                                        <div className="text-center">
                                            <Skeleton height={25} width={25} />
                                            <Skeleton count={2} />
                                        </div>
                                    </Card.Body>
                                </Card>
                            </div>
                        ))}
                    </div>
                    <div className="select_all_course_btn pb-3">
                        <Skeleton height={40} width="330px" borderRadius={15}/>
                    </div>
                </div>
            </>
        )
    }
}