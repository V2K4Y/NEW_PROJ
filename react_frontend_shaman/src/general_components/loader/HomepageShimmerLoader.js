import React, { Component } from "react";
import { Card } from "react-bootstrap";
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './ShimmerLoaderStyle.css';

export default class HomepageShimmerLoader extends Component {
    render() {
        return (
            <div className="parent_shimmer_style">
                {/* Header */}
                <div className="row without_cureved_header_style justify-content-between">
                    <div className="col-3 text-start">
                        <Skeleton height={30} width={130} />
                    </div>
                    <div className="col-2 text-end">
                        <Skeleton height={30} width={30} />
                    </div>
                </div>
                <div>
                    <div style={{ padding: '0 15px'}}>
                        {/* Banner */}
                        <Skeleton height={180} width="100%" />
                        {/* Stats */}
                        <div className="row justify-content-evenly mt-5">
                            <div className={'col-4 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div style={{ marginTop: '-25px' }}><Skeleton height={40} width={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton width="80%" /></Card.Title>
                                        <Card.Text><Skeleton count={1} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-4 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="custom-skeleton" style={{ marginTop: '-25px' }}><Skeleton height={40} width={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton width="80%" /></Card.Title>
                                        <Card.Text><Skeleton count={1} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-4 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="custom-skeleton" style={{ marginTop: '-25px' }}><Skeleton height={40} width={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton width="80%" /></Card.Title>
                                        <Card.Text><Skeleton count={1} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                        </div>
                        {/* Masthead tagline */}
                        <div className="text-center" style={{padding: '10px'}}>
                            <Skeleton height={30} count={2}/>
                            <Skeleton height={30} width={250} borderRadius={20}/>
                        </div>
                        {/* Live Class */}
                        <div className="text-center mt-2"><Skeleton width="40%" height={30} /></div>
                        <div><Skeleton count={1} width="400px" /></div>
                        <div className="row justify-content-evenly mt-1">
                            <div className={'col-12 col-md-12 col-sm-12 text-center'}>
                                <div className="mb-3" style={{ width: '100%'}}>
                                    <Skeleton height={260} width="100%" borderRadius={15} />
                                    <Skeleton height={25} width="300px" count={2}/>
                                    <Skeleton width="200px" height={40} />
                                </div>
                            </div>
                        </div>
                        {/* Video Course */}
                        <div className="text-center mt-2"><Skeleton width="40%" height={30} /></div>
                        <div><Skeleton count={1} width="400px" /></div>
                        <div className="row justify-content-evenly mt-1">
                            <div className={'col-12 col-md-12 col-sm-12 text-center'}>
                                <div className="mb-3" style={{ width: '100%'}}>
                                    <Skeleton height={260} width="100%" borderRadius={15} />
                                    <Skeleton height={25} width="300px" count={2}/>
                                    <Skeleton width="200px" height={40} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}