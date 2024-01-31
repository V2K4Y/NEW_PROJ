import { Component } from 'react';
import { MdArrowBackIosNew } from 'react-icons/md';

export default class EGBackArrow extends Component {

    render() {
        return (
            <div style={{ display: 'inline-block', paddingLeft: '4px', paddingRight: '10px' }} onClick={this.props.onClick}>
                <MdArrowBackIosNew />
            </div>
        )
    }
}