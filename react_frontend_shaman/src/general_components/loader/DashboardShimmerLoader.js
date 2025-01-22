import React, { Component } from "react";
import { Card } from "react-bootstrap";
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import './ShimmerLoaderStyle.css';

export default class DashboardShimmerLoader extends Component {
    render() {
        return (
            <>
                {/* Header */}
                <div className="row cureved_header_style">
                    <div className="col-2">
                        <Skeleton height={30} count={1} />
                    </div>
                    <div className="col-8">
                        <Skeleton height={30} count={1} />
                    </div>
                    <div className="col-2">
                        <Skeleton height={30} />
                    </div>
                </div>
                <div className="pos-relative">
                    <div style={{ padding: '0 15px'}}>
                        {/* Banner */}
                        <Skeleton height={180} width="100%" />
                        {/* Stats */}
                        <div className="row justify-content-evenly mt-5 flex-nowrap">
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
                        {/* Live Class */}
                        <div><Skeleton width="30%" height={20} /></div>
                        <div><Skeleton count={1} /></div>
                        <div className="row justify-content-evenly mt-1" style={{ overflowAuto: 'auto', flexWrap: 'nowrap' }}>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="m-2" ><Skeleton height={50} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Card.Title>
                                            <div className="row">
                                                <div className="col pe-0"><Skeleton width={50} /></div>
                                                <div className="col ps-0"><Skeleton width={30} /></div>
                                            </div>
                                        </Card.Title>
                                        <Card.Text><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="m-2" ><Skeleton height={50} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Card.Title>
                                            <div className="row">
                                                <div className="col pe-0"><Skeleton width={50} /></div>
                                                <div className="col ps-0"><Skeleton width={30} /></div>
                                            </div>
                                        </Card.Title>
                                        <Card.Text><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="m-2" ><Skeleton height={50} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Card.Title>
                                            <div className="row">
                                                <div className="col pe-0"><Skeleton width={50} /></div>
                                                <div className="col ps-0"><Skeleton width={30} /></div>
                                            </div>
                                        </Card.Title>
                                        <Card.Text><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div className="m-2" ><Skeleton height={50} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Card.Title>
                                            <div className="row">
                                                <div className="col pe-0"><Skeleton width={50} /></div>
                                                <div className="col ps-0"><Skeleton width={30} /></div>
                                            </div>
                                        </Card.Title>
                                        <Card.Text><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                        </div>
                        {/* Testseries */}
                        <div><Skeleton width="30%" height={20} /></div>
                        <div><Skeleton count={1} /></div>
                        <div className="row justify-content-evenly mt-5" style={{ overflowAuto: 'auto', flexWrap: 'nowrap' }}>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div style={{ marginTop: '-25px' }} ><Skeleton width={40} height={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Skeleton width="100%" height={20} count={1} />
                                        <Card.Text className="mt-2"><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div style={{ marginTop: '-25px' }} ><Skeleton width={40} height={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Skeleton width="100%" height={20} count={1} />
                                        <Card.Text className="mt-2"><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div style={{ marginTop: '-25px' }} ><Skeleton width={40} height={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Skeleton width="100%" height={20} count={1} />
                                        <Card.Text className="mt-2"><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                            <div className={'col-5 col-md-3 col-sm-3 text-center'}>
                                <Card className="mb-3">
                                    <div style={{ marginTop: '-25px' }} ><Skeleton width={40} height={40} /></div>
                                    <Card.Body>
                                        <Card.Title><Skeleton /></Card.Title>
                                        <Skeleton width="100%" height={20} count={1} />
                                        <Card.Text className="mt-2"><Skeleton count={1} height={25} /></Card.Text>
                                    </Card.Body>
                                </Card>
                            </div>
                        </div>
                        {/* Daily Updates */}
                        <div><Skeleton width="30%" height={20} /></div>
                        <div className="row justify-content-evenly mt-1" style={{ overflowAuto: 'auto', flexWrap: 'nowrap' }}>
                            <div className={'col-11 col-md-6 col-sm-6 text-center'}>
                                <Skeleton height={97} />
                            </div>
                            <div className={'col-11 col-md-6 col-sm-6 text-center'}>
                                <Skeleton height={97} />
                            </div>
                        </div>
                    </div>
                    <div className="footer_shimmer_animation bottom_nav">
                        <div className="row">
                            <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                            <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                            <div className="col-4 bottom_nav_conetnt"><Skeleton width={20} height={20} /><Skeleton width="70%" /></div>
                        </div>
                    </div>
                </div>
            </>
        )
    }
}